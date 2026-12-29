import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	ForbiddenError,
	NotFoundError,
	ValidationError,
} from "../../lib/error/index.js";
import {
	getSupabaseClient,
	resetSupabaseClientForTests,
	StorageConfigError,
} from "../../lib/supabase.js";
import {
	CV_SIGNED_URL_TTL_SECONDS,
	DOCX_MIME_TYPE,
	MAX_CV_FILE_SIZE_BYTES,
	PDF_MIME_TYPE,
	storageService,
	StorageServiceError,
	UnsupportedPreviewError,
	validateCvUpload,
} from "./storage.service.js";

const mockUpload = vi.fn();
const mockRemove = vi.fn();
const mockCreateSignedUrl = vi.fn();
const mockList = vi.fn();
const mockDownload = vi.fn();

vi.mock("@supabase/supabase-js", () => ({
	createClient: vi.fn(() => ({
		storage: {
			from: vi.fn(() => ({
				upload: mockUpload,
				remove: mockRemove,
				createSignedUrl: mockCreateSignedUrl,
				list: mockList,
				download: mockDownload,
			})),
		},
	})),
}));

const mockProfileFindUnique = vi.fn();
const mockProfileDelete = vi.fn();
const mockProfileUpdate = vi.fn();

vi.mock("../../db/db_config.js", () => ({
	db: {
		profile: {
			findUnique: (...args: unknown[]) => mockProfileFindUnique(...args),
			delete: (...args: unknown[]) => mockProfileDelete(...args),
			update: (...args: unknown[]) => mockProfileUpdate(...args),
		},
	},
}));

import {
	deleteProfileController,
	getProfileCvController,
	getProfileCvStatusController,
} from "../../controllers/profilePage/profileController.js";

const VALID_PDF_BUFFER = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n");
const VALID_DOCX_BUFFER = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);

const ORIGINAL_URL = process.env.SUPABASE_URL;
const ORIGINAL_KEY = process.env.SUPABASE_KEY;

beforeEach(() => {
	resetSupabaseClientForTests();
	process.env.SUPABASE_URL = "https://example.supabase.co";
	process.env.SUPABASE_KEY = "test-service-role-key";
	mockUpload.mockReset();
	mockRemove.mockReset();
	mockCreateSignedUrl.mockReset();
	mockList.mockReset();
	mockDownload.mockReset();
	mockProfileFindUnique.mockReset();
	mockProfileDelete.mockReset();
	mockProfileUpdate.mockReset();
});

afterEach(() => {
	resetSupabaseClientForTests();
	if (ORIGINAL_URL === undefined) delete process.env.SUPABASE_URL;
	else process.env.SUPABASE_URL = ORIGINAL_URL;
	if (ORIGINAL_KEY === undefined) delete process.env.SUPABASE_KEY;
	else process.env.SUPABASE_KEY = ORIGINAL_KEY;
});

describe("Supabase lazy client & CV validation", () => {
	it("throws 503 StorageConfigError lazily when Supabase env vars are missing", () => {
		delete process.env.SUPABASE_URL;
		delete process.env.SUPABASE_KEY;
		resetSupabaseClientForTests();
		expect(() => getSupabaseClient()).toThrow(StorageConfigError);
	});

	it("validates PDF/DOCX magic bytes, MIME types, 5 MB limit, and PDF-only preview enforcement", () => {
		const pdf = validateCvUpload(VALID_PDF_BUFFER, "resume.pdf", PDF_MIME_TYPE);
		expect(pdf.extension).toBe("pdf");
		expect(pdf.mimeType).toBe(PDF_MIME_TYPE);

		const docx = validateCvUpload(
			VALID_DOCX_BUFFER,
			"resume.docx",
			DOCX_MIME_TYPE,
		);
		expect(docx.extension).toBe("docx");

		// Reject DOCX when preview-only is required
		expect(() =>
			validateCvUpload(VALID_DOCX_BUFFER, "resume.docx", DOCX_MIME_TYPE, {
				requirePdf: true,
			}),
		).toThrow(UnsupportedPreviewError);

		// Reject spoofed magic bytes
		expect(() =>
			validateCvUpload(Buffer.from("not a pdf"), "fake.pdf", PDF_MIME_TYPE),
		).toThrow(ValidationError);

		// Reject oversized (> 5 MB)
		const oversized = Buffer.alloc(MAX_CV_FILE_SIZE_BYTES + 1, 0x25);
		expect(() =>
			validateCvUpload(oversized, "huge.pdf", PDF_MIME_TYPE),
		).toThrow(ValidationError);
	});
});

describe("storageService", () => {
	it("uploads to private cvs/<userId>/cv.<ext>, cleans up old object on cross-extension replace, and creates 5-min signed URL", async () => {
		mockUpload.mockResolvedValueOnce({ error: null });
		mockRemove.mockResolvedValueOnce({ error: null });

		const validated = validateCvUpload(
			VALID_PDF_BUFFER,
			"my_cv.pdf",
			PDF_MIME_TYPE,
		);
		const meta = await storageService.uploadUserCv(
			"user-1",
			VALID_PDF_BUFFER,
			validated,
			"cvs/user-1/cv.docx",
		);

		expect(meta.cvStoragePath).toBe("cvs/user-1/cv.pdf");
		expect(mockUpload).toHaveBeenCalledWith(
			"cvs/user-1/cv.pdf",
			VALID_PDF_BUFFER,
			{ contentType: PDF_MIME_TYPE, upsert: true },
		);
		expect(mockRemove).toHaveBeenCalledWith(["cvs/user-1/cv.docx"]);

		mockCreateSignedUrl.mockResolvedValueOnce({
			data: { signedUrl: "https://example.supabase.co/signed/cv.pdf?token=abc" },
			error: null,
		});
		const signed = await storageService.createCvSignedUrl("cvs/user-1/cv.pdf");
		expect(signed.expiresIn).toBe(CV_SIGNED_URL_TTL_SECONDS);
		expect(signed.signedUrl).toContain("token=abc");
	});

	it("surfaces a clear 503 error when the Supabase bucket is missing", async () => {
		mockUpload.mockResolvedValueOnce({
			error: { message: "Bucket not found" },
		});
		const validated = validateCvUpload(
			VALID_PDF_BUFFER,
			"my_cv.pdf",
			PDF_MIME_TYPE,
		);
		await expect(
			storageService.uploadUserCv("user-1", VALID_PDF_BUFFER, validated),
		).rejects.toMatchObject({ statusCode: 503 });
	});
});

describe("Profile CV controllers (auth, ownership, preview, delete ordering)", () => {
	function makeRes() {
		const res: any = {
			statusCode: 200,
			headers: {} as Record<string, string>,
			body: null as unknown,
			setHeader(k: string, v: string) {
				this.headers[k] = v;
			},
			status(code: number) {
				this.statusCode = code;
				return this;
			},
			json(payload: unknown) {
				this.body = payload;
				return this;
			},
		};
		return res;
	}

	it("rejects DOCX on GET /api/profile/cv?mode=preview with 415 UnsupportedPreviewError", async () => {
		mockProfileFindUnique.mockResolvedValueOnce({
			cvStoragePath: "cvs/user-1/cv.docx",
			cvFileName: "resume.docx",
			cvMimeType: DOCX_MIME_TYPE,
			cvUpdatedAt: new Date("2026-12-28T00:00:00Z"),
		});

		await expect(
			getProfileCvController(
				{ user: { id: "user-1" }, query: { mode: "preview" } } as any,
				makeRes(),
			),
		).rejects.toBeInstanceOf(UnsupportedPreviewError);
	});

	it("rejects access if stored path does not belong to the authenticated user (403)", async () => {
		mockProfileFindUnique.mockResolvedValueOnce({
			cvStoragePath: "cvs/other-user/cv.pdf",
			cvFileName: "other.pdf",
			cvMimeType: PDF_MIME_TYPE,
			cvUpdatedAt: new Date(),
		});

		await expect(
			getProfileCvController(
				{ user: { id: "user-1" }, query: { mode: "preview" } } as any,
				makeRes(),
			),
		).rejects.toBeInstanceOf(ForbiddenError);
	});

	it("returns 404 when no CV exists on the profile", async () => {
		mockProfileFindUnique.mockResolvedValueOnce({ cvStoragePath: null });
		await expect(
			getProfileCvController(
				{ user: { id: "user-1" }, query: { mode: "preview" } } as any,
				makeRes(),
			),
		).rejects.toBeInstanceOf(NotFoundError);
	});

	it("deletes Profile DB row FIRST, then deletes storage object; logs warning without failing if storage cleanup fails", async () => {
		const callOrder: string[] = [];
		mockProfileFindUnique.mockResolvedValueOnce({
			cvStoragePath: "cvs/user-1/cv.pdf",
		});
		mockProfileDelete.mockImplementationOnce(async () => {
			callOrder.push("db.delete");
			return {};
		});
		mockRemove.mockImplementationOnce(async () => {
			callOrder.push("storage.remove");
			return { error: { message: "Temporary storage outage" } };
		});
		const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

		const res = makeRes();
		await deleteProfileController(
			{ user: { id: "user-1" }, params: { id: "user-1" } } as any,
			res,
		);

		expect(callOrder).toEqual(["db.delete", "storage.remove"]);
		expect(res.statusCode).toBe(200);
		expect(warnSpy).toHaveBeenCalled();
		warnSpy.mockRestore();
	});

	it("rejects deleting another user's profile with 403 ForbiddenError", async () => {
		await expect(
			deleteProfileController(
				{ user: { id: "user-1" }, params: { id: "user-2" } } as any,
				makeRes(),
			),
		).rejects.toBeInstanceOf(ForbiddenError);
		expect(mockProfileDelete).not.toHaveBeenCalled();
	});

	it("checkCvExists and getProfileCvStatusController verify storage presence rather than trusting DB alone", async () => {
		// Case 1: DB has path AND storage has object -> available: true
		mockProfileFindUnique.mockResolvedValueOnce({
			cvStoragePath: "cvs/user-1/cv.pdf",
			cvFileName: "Amr_CV.pdf",
			cvMimeType: PDF_MIME_TYPE,
			cvUpdatedAt: new Date("2026-12-28T00:00:00Z"),
		});
		mockList.mockResolvedValueOnce({
			data: [{ name: "cv.pdf" }],
			error: null,
		});
		const resAvailable = makeRes();
		await getProfileCvStatusController(
			{ user: { id: "user-1" } } as any,
			resAvailable,
		);
		expect(resAvailable.statusCode).toBe(200);
		expect((resAvailable.body as any).data).toMatchObject({
			available: true,
			fileName: "Amr_CV.pdf",
		});

		// Case 2: DB has path, but object is missing in storage -> available: false
		mockProfileFindUnique.mockResolvedValueOnce({
			cvStoragePath: "cvs/user-1/cv.pdf",
			cvFileName: "Amr_CV.pdf",
			cvMimeType: PDF_MIME_TYPE,
			cvUpdatedAt: new Date("2026-12-28T00:00:00Z"),
		});
		mockList.mockResolvedValueOnce({
			data: [],
			error: null,
		});
		const resMissing = makeRes();
		await getProfileCvStatusController(
			{ user: { id: "user-1" } } as any,
			resMissing,
		);
		expect((resMissing.body as any).data).toEqual({ available: false });

		// Case 3: DB path belongs to another user -> available: false (never calls storage)
		mockProfileFindUnique.mockResolvedValueOnce({
			cvStoragePath: "cvs/user-2/cv.pdf",
			cvFileName: "Other.pdf",
			cvMimeType: PDF_MIME_TYPE,
			cvUpdatedAt: new Date("2026-12-28T00:00:00Z"),
		});
		const resForeign = makeRes();
		await getProfileCvStatusController(
			{ user: { id: "user-1" } } as any,
			resForeign,
		);
		expect((resForeign.body as any).data).toEqual({ available: false });
		expect(mockList).toHaveBeenCalledTimes(2);
	});

	it("downloadUserCv downloads stored bytes and maps missing objects to 404 StorageServiceError", async () => {
		mockDownload.mockResolvedValueOnce({
			data: new Blob([VALID_PDF_BUFFER]),
			error: null,
		});
		const buf = await storageService.downloadUserCv("cvs/user-1/cv.pdf");
		expect(buf.equals(VALID_PDF_BUFFER)).toBe(true);

		mockDownload.mockResolvedValueOnce({
			data: null,
			error: { message: "Object not found" },
		});
		await expect(
			storageService.downloadUserCv("cvs/user-1/cv.pdf"),
		).rejects.toMatchObject({
			statusCode: 404,
		});
	});
});
