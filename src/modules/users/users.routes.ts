import { Router } from "express";
import { db } from "../../db/db_config.js";
import asyncHandler from "../../lib/async.handler.js";
import isAuthenticated from "../../middlewares/auth.js";
import { uploadCV } from "../../middlewares/uploads.js";
import {
	StorageServiceError,
	isOwnedCvPath,
	storageService,
	validateCvUpload,
} from "../storage/storage.service.js";
import { parseCv } from "./users.service.js";

const router = Router();

router.post(
	"/cv_parser",
	isAuthenticated,
	uploadCV.single("file"),
	asyncHandler(async (req, res) => {
		if (!req.file?.buffer.length) {
			return res.status(400).json({ message: "Choose a non-empty CV file." });
		}

		const result = await parseCv(req.file.buffer, req.file.originalname);
		if (result.success === false) {
			const { status, ...error } = result;
			return res.status(status).json(error);
		}
		res.setHeader("Cache-Control", "no-store");
		return res.json(result);
	}),
);

/**
 * POST /api/users/cv_parser/existing
 * Parses the authenticated user's existing CV directly from private Supabase Storage
 * using the same validation and parseCv() pipeline, without re-uploading or trusting
 * any client-supplied file path or URL.
 */
router.post(
	"/cv_parser/existing",
	isAuthenticated,
	asyncHandler(async (req, res) => {
		const userId = req.user.id;
		const profile = await db.profile.findUnique({
			where: { userId },
			select: {
				cvStoragePath: true,
				cvFileName: true,
				cvMimeType: true,
			},
		});

		if (!profile?.cvStoragePath) {
			return res.status(404).json({
				success: false,
				code: "CV_NOT_FOUND",
				message: "No existing CV was found on your account. Please upload a CV.",
			});
		}

		if (!isOwnedCvPath(userId, profile.cvStoragePath)) {
			return res.status(403).json({
				success: false,
				code: "FORBIDDEN",
				message: "You do not have access to this CV.",
			});
		}

		let buffer: Buffer;
		try {
			buffer = await storageService.downloadUserCv(profile.cvStoragePath);
		} catch (cause) {
			if (cause instanceof StorageServiceError && cause.statusCode === 404) {
				return res.status(404).json({
					success: false,
					code: "CV_FILE_MISSING",
					message:
						"Your saved CV file is no longer available in storage. Please upload a new CV.",
				});
			}
			throw cause;
		}

		const fileName =
			profile.cvFileName ||
			(profile.cvStoragePath.endsWith(".docx") ? "cv.docx" : "cv.pdf");
		const validated = validateCvUpload(
			buffer,
			fileName,
			profile.cvMimeType ?? undefined,
		);

		const result = await parseCv(buffer, validated.fileName);
		if (result.success === false) {
			const { status, ...error } = result;
			return res.status(status).json(error);
		}
		res.setHeader("Cache-Control", "no-store");
		return res.json(result);
	}),
);

export default router;
