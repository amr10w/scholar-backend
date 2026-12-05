import multer from "multer";
import { createFileFilter } from "../config/multer.js";
import { ValidationError } from "../lib/error/index.js";

const uploadAvatar = multer({
	storage: multer.memoryStorage(),
	limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
	fileFilter: createFileFilter(["image/png", "image/jpeg", "image/jpg"]),
});

const uploadCV = multer({
	storage: multer.memoryStorage(),
	limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
	fileFilter: (_req, file, callback) => {
		// Browsers may supply a generic MIME type. The parser verifies the file contents.
		if (/\.(pdf|docx)$/i.test(file.originalname)) return callback(null, true);
		callback(new ValidationError("Choose a PDF or DOCX CV."));
	},
});

const uploadExcel = multer({
	storage: multer.memoryStorage(),
	limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
	fileFilter: createFileFilter([
		"application/vnd.ms-excel",
		"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	]),
});

export { uploadAvatar, uploadCV, uploadExcel };
