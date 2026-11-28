import { Router } from "express";
import asyncHandler from "../../lib/async.handler.js";
import isAuthenticated from "../../middlewares/auth.js";
import { uploadCV } from "../../middlewares/uploads.js";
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

export default router;
