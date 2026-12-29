import express from "express";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	PDF_MIME_TYPE,
	StorageServiceError,
} from "../storage/storage.service.js";

const mockFindUnique = vi.fn();
const mockDownloadUserCv = vi.fn();
const mockParseCv = vi.fn();
let currentUserId: string | null = "user-1";

vi.mock("../../db/db_config.js", () => ({
	db: {
		profile: {
			findUnique: (...args: unknown[]) => mockFindUnique(...args),
		},
	},
}));

vi.mock("../../middlewares/auth.js", () => ({
	default: (req: any, res: any, next: any) => {
		if (!currentUserId) {
			return res.status(401).json({ message: "Unauthorized" });
		}
		req.user = { id: currentUserId };
		next();
	},
}));

vi.mock("../storage/storage.service.js", async (importOriginal) => {
	const actual = await importOriginal<
		typeof import("../storage/storage.service.js")
	>();
	return {
		...actual,
		storageService: {
			...actual.storageService,
			downloadUserCv: (...args: unknown[]) => mockDownloadUserCv(...args),
		},
	};
});

vi.mock("./users.service.js", () => ({
	parseCv: (...args: unknown[]) => mockParseCv(...args),
}));

import usersRouter from "./users.routes.js";

const VALID_PDF_BUFFER = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n");

async function callExistingParser() {
	const app = express();
	app.use(express.json());
	app.use("/api/users", usersRouter);
	app.use((err: any, _req: any, res: any, _next: any) => {
		res.status(err?.statusCode ?? 500).json({ message: err?.message ?? "Error" });
	});

	const server = app.listen(0);
	try {
		const { port } = server.address() as AddressInfo;
		const res = await fetch(
			`http://127.0.0.1:${port}/api/users/cv_parser/existing`,
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				// Even if a client tries to pass another user's path, the server ignores it
				body: JSON.stringify({
					storagePath: "cvs/victim-user/cv.pdf",
					userId: "victim-user",
				}),
			},
		);
		const body = await res.json();
		return { status: res.status, body };
	} finally {
		server.close();
	}
}

beforeEach(() => {
	currentUserId = "user-1";
	mockFindUnique.mockReset();
	mockDownloadUserCv.mockReset();
	mockParseCv.mockReset();
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe("POST /api/users/cv_parser/existing", () => {
	it("parses the authenticated user's existing CV using parseCv() and ignores any client-provided path", async () => {
		mockFindUnique.mockResolvedValueOnce({
			cvStoragePath: "cvs/user-1/cv.pdf",
			cvFileName: "Amr_Wahidi_Resume.pdf",
			cvMimeType: PDF_MIME_TYPE,
		});
		mockDownloadUserCv.mockResolvedValueOnce(VALID_PDF_BUFFER);
		mockParseCv.mockResolvedValueOnce({
			success: true,
			data: { full_name: "Amr Wahidi", skills: ["TypeScript", "Python"] },
		});

		const { status, body } = await callExistingParser();

		expect(status).toBe(200);
		expect(body).toEqual({
			success: true,
			data: { full_name: "Amr Wahidi", skills: ["TypeScript", "Python"] },
		});
		expect(mockFindUnique).toHaveBeenCalledWith(
			expect.objectContaining({ where: { userId: "user-1" } }),
		);
		expect(mockDownloadUserCv).toHaveBeenCalledWith("cvs/user-1/cv.pdf");
		expect(mockParseCv).toHaveBeenCalledWith(
			VALID_PDF_BUFFER,
			"Amr_Wahidi_Resume.pdf",
		);
	});

	it("returns 401 when unauthenticated", async () => {
		currentUserId = null;
		const { status } = await callExistingParser();
		expect(status).toBe(401);
		expect(mockFindUnique).not.toHaveBeenCalled();
	});

	it("returns 404 CV_NOT_FOUND when the user has no saved CV", async () => {
		mockFindUnique.mockResolvedValueOnce({
			cvStoragePath: null,
			cvFileName: null,
			cvMimeType: null,
		});
		const { status, body } = await callExistingParser();
		expect(status).toBe(404);
		expect(body.code).toBe("CV_NOT_FOUND");
		expect(mockDownloadUserCv).not.toHaveBeenCalled();
	});

	it("returns 403 FORBIDDEN when the stored path does not belong to the authenticated user", async () => {
		mockFindUnique.mockResolvedValueOnce({
			cvStoragePath: "cvs/user-2/cv.pdf",
			cvFileName: "Other.pdf",
			cvMimeType: PDF_MIME_TYPE,
		});
		const { status, body } = await callExistingParser();
		expect(status).toBe(403);
		expect(body.code).toBe("FORBIDDEN");
		expect(mockDownloadUserCv).not.toHaveBeenCalled();
	});

	it("returns 404 CV_FILE_MISSING when the DB has a path but the object is missing in storage", async () => {
		mockFindUnique.mockResolvedValueOnce({
			cvStoragePath: "cvs/user-1/cv.pdf",
			cvFileName: "Missing.pdf",
			cvMimeType: PDF_MIME_TYPE,
		});
		mockDownloadUserCv.mockRejectedValueOnce(
			new StorageServiceError("Stored CV file was not found.", 404),
		);
		const { status, body } = await callExistingParser();
		expect(status).toBe(404);
		expect(body.code).toBe("CV_FILE_MISSING");
		expect(mockParseCv).not.toHaveBeenCalled();
	});
});
