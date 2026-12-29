import { Router } from "express";
import asyncHandler from "../../lib/async.handler.js";
import isAuthenticated from "../../middlewares/auth.js";
import { uploadCV } from "../../middlewares/uploads.js";
import {
    createProfileController,
    updateProfileController,
    getProfileController,
    deleteProfileController,
    uploadProfileCvController,
    getProfileCvController,
    getProfileCvStatusController,
} from "../../controllers/profilePage/profileController.js";

const router = Router();

router.post(
    "/cv",
    isAuthenticated,
    uploadCV.single("file"),
    asyncHandler(uploadProfileCvController),
);
router.get("/cv/status", isAuthenticated, asyncHandler(getProfileCvStatusController));
router.get("/cv", isAuthenticated, asyncHandler(getProfileCvController));

router.post("/", isAuthenticated, createProfileController);  // Insert
router.patch("/", isAuthenticated, updateProfileController); // Update
router.get("/", isAuthenticated, getProfileController);  // Get
router.delete("/:id", isAuthenticated, asyncHandler(deleteProfileController)); // Delete

export default router;
