import path from "node:path";
import { BaseError } from "../../lib/error/BaseError.js";
import { ValidationError } from "../../lib/error/index.js";
import { getSupabaseClient } from "../../lib/supabase.js";

export const MAX_CV_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
export const CV_SIGNED_URL_TTL_SECONDS = 5 * 60; // 5 minutes
export const PDF_MIME_TYPE = "application/pdf";
export const DOCX_MIME_TYPE =
	"application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const PDF_MAGIC = Buffer.from("%PDF-", "ascii");
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

export class StorageServiceError extends BaseError {
	statusCode: number;
	constructor(message: string, statusCode = 502) {
		super(message);
		this.statusCode = statusCode;
	}
}

export class UnsupportedPreviewError extends BaseError {
	statusCode = 415;
	constructor(
		public message: string = "Browser preview is available for PDF files only. Download your DOCX to view it.",
	) {
		super(message);
	}
}

export interface ValidatedCvFile {
	extension: "pdf" | "docx";
	mimeType: typeof PDF_MIME_TYPE | typeof DOCX_MIME_TYPE;
	fileName: string;
}

export interface StoredCvMetadata {
	cvStoragePath: string;
	cvFileName: string;
	cvMimeType: string;
	cvUpdatedAt: Date;
}

export function getCvBucketName(): string {
	return process.env.SUPABASE_CV_BUCKET?.trim() || "cvs";
}

export function buildUserCvStoragePath(
	userId: string,
	extension: "pdf" | "docx",
): string {
	return `cvs/${userId}/cv.${extension}`;
}

export function isOwnedCvPath(userId: string, storagePath: string): boolean {
	return (
		storagePath === `cvs/${userId}/cv.pdf` ||
		storagePath === `cvs/${userId}/cv.docx`
	);
}

export function sanitizeCvFileName(originalName: string): string {
	const base = path.basename(originalName || "cv.pdf").trim();
	const cleaned = base.replace(/[\u0000-\u001f\u007f/\\]/g, "_").slice(0, 180);
	return cleaned || "cv.pdf";
}

/**
 * Authoritative server-side CV validation checking size, extension, MIME type, and magic bytes.
 * Note: The signup/profile upload flow accepts both PDF and DOCX (for CV autofill and download),
 * while the preview feature (`requirePdf = true` or `GET /api/profile/cv?mode=preview`) is strictly PDF-only.
 */
export function validateCvUpload(
	buffer: Buffer,
	originalName: string,
	reportedMimeType: string | undefined,
	options?: { requirePdf?: boolean },
): ValidatedCvFile {
	if (!buffer || buffer.length === 0) {
		throw new ValidationError("The CV file is empty.");
	}
	if (buffer.length > MAX_CV_FILE_SIZE_BYTES) {
		throw new ValidationError("CV file must be 2 MB or smaller.");
	}

	const fileName = sanitizeCvFileName(originalName);
	const ext = path.extname(fileName).toLowerCase();
	const mime = (reportedMimeType ?? "").trim().toLowerCase();

	const hasPdfMagic =
		buffer.length >= PDF_MAGIC.length &&
		buffer.subarray(0, PDF_MAGIC.length).equals(PDF_MAGIC);
	const hasZipMagic =
		buffer.length >= ZIP_MAGIC.length &&
		buffer.subarray(0, ZIP_MAGIC.length).equals(ZIP_MAGIC);

	if (ext === ".pdf") {
		const mimeAllowed =
			!mime || mime === PDF_MIME_TYPE || mime === "application/octet-stream";
		if (!hasPdfMagic || !mimeAllowed) {
			throw new ValidationError(
				"Invalid PDF file. Please upload a valid PDF document.",
			);
		}
		return { extension: "pdf", mimeType: PDF_MIME_TYPE, fileName };
	}

	if (ext === ".docx") {
		if (options?.requirePdf) {
			throw new UnsupportedPreviewError(
				"Only PDF files are supported for CV preview.",
			);
		}
		const mimeAllowed =
			!mime || mime === DOCX_MIME_TYPE || mime === "application/octet-stream";
		if (!hasZipMagic || !mimeAllowed) {
			throw new ValidationError(
				"Invalid DOCX file. Please upload a valid Word document.",
			);
		}
		return { extension: "docx", mimeType: DOCX_MIME_TYPE, fileName };
	}

	throw new ValidationError(
		options?.requirePdf
			? "Only PDF files are supported for CV preview."
			: "Only PDF and DOCX files are supported.",
	);
}

function classifySupabaseStorageError(
	message: string | undefined,
	action: string,
): StorageServiceError {
	const raw = (message ?? "").trim();
	const lower = raw.toLowerCase();
	if (lower.includes("bucket") && lower.includes("not found")) {
		return new StorageServiceError(
			`CV storage bucket "${getCvBucketName()}" was not found. Create a private bucket named "${getCvBucketName()}" in Supabase Storage.`,
			503,
		);
	}
	if (lower.includes("not found") || lower.includes("object not found")) {
		return new StorageServiceError("Stored CV file was not found.", 404);
	}
	return new StorageServiceError(
		raw ? `Failed to ${action} CV: ${raw}` : `Failed to ${action} CV.`,
		502,
	);
}

export const storageService = {
	async uploadUserCv(
		userId: string,
		buffer: Buffer,
		validated: ValidatedCvFile,
		previousStoragePath?: string | null,
	): Promise<StoredCvMetadata> {
		const supabase = getSupabaseClient();
		const bucket = getCvBucketName();
		const storagePath = buildUserCvStoragePath(userId, validated.extension);

		const { error } = await supabase.storage
			.from(bucket)
			.upload(storagePath, buffer, {
				contentType: validated.mimeType,
				upsert: true,
			});

		if (error) {
			throw classifySupabaseStorageError(error.message, "upload");
		}

		// Clean up old object when replacing across extensions (e.g. .docx -> .pdf)
		if (
			previousStoragePath &&
			previousStoragePath !== storagePath &&
			isOwnedCvPath(userId, previousStoragePath)
		) {
			try {
				await supabase.storage.from(bucket).remove([previousStoragePath]);
			} catch (cleanupErr) {
				console.warn(
					"[storageService] Could not remove previous CV object:",
					cleanupErr instanceof Error ? cleanupErr.message : "unknown error",
				);
			}
		}

		return {
			cvStoragePath: storagePath,
			cvFileName: validated.fileName,
			cvMimeType: validated.mimeType,
			cvUpdatedAt: new Date(),
		};
	},

	async createCvSignedUrl(
		storagePath: string,
		options?: { downloadFileName?: string },
	): Promise<{ signedUrl: string; expiresIn: number }> {
		const supabase = getSupabaseClient();
		const bucket = getCvBucketName();

		const { data, error } = await supabase.storage
			.from(bucket)
			.createSignedUrl(
				storagePath,
				CV_SIGNED_URL_TTL_SECONDS,
				options?.downloadFileName
					? { download: options.downloadFileName }
					: undefined,
			);

		if (error || !data?.signedUrl) {
			throw classifySupabaseStorageError(
				error?.message,
				"generate signed URL for",
			);
		}

		return {
			signedUrl: data.signedUrl,
			expiresIn: CV_SIGNED_URL_TTL_SECONDS,
		};
	},

	async deleteUserCv(storagePath: string): Promise<void> {
		const supabase = getSupabaseClient();
		const bucket = getCvBucketName();

		const { error } = await supabase.storage
			.from(bucket)
			.remove([storagePath]);

		if (error) {
			throw classifySupabaseStorageError(error.message, "delete");
		}
	},

	async checkCvExists(storagePath: string): Promise<boolean> {
		try {
			const supabase = getSupabaseClient();
			const bucket = getCvBucketName();
			const directory = path.posix.dirname(storagePath);
			const fileName = path.posix.basename(storagePath);

			const { data, error } = await supabase.storage
				.from(bucket)
				.list(directory === "." ? "" : directory, {
					limit: 10,
					search: fileName,
				});

			if (error || !Array.isArray(data)) {
				return false;
			}
			return data.some((entry) => entry?.name === fileName);
		} catch {
			return false;
		}
	},

	async downloadUserCv(storagePath: string): Promise<Buffer> {
		const supabase = getSupabaseClient();
		const bucket = getCvBucketName();

		const { data, error } = await supabase.storage
			.from(bucket)
			.download(storagePath);

		if (error || !data) {
			throw classifySupabaseStorageError(error?.message, "download");
		}

		const arrayBuffer = await data.arrayBuffer();
		return Buffer.from(arrayBuffer);
	},
};

export default storageService;
