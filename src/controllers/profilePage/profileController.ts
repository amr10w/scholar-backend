import { db } from "../../db/db_config.js";
import {
    ForbiddenError,
    NotFoundError,
    ValidationError,
} from "../../lib/error/index.js";
import {
    isOwnedCvPath,
    PDF_MIME_TYPE,
    storageService,
    UnsupportedPreviewError,
    validateCvUpload,
} from "../../modules/storage/storage.service.js";
import {
    isValidUniversityEmail,
    UNIVERSITY_EMAIL_ERROR_MESSAGE,
} from "../../utils/universityEmail.js";

function validateOptionalUniversityEmail(value: unknown): string | null {
    if (value === undefined || value === null || value === "") return null;
    if (typeof value !== "string" || !isValidUniversityEmail(value)) {
        return UNIVERSITY_EMAIL_ERROR_MESSAGE;
    }
    return null;
}

export const createProfileController = async (req, res) => {
    try {
        const userId = req.user.id;
        const {
            firstName,
            lastName,
            gender,
            country,
            governorate,
            university,
            faculty,
            department,
            graduationYear,
            linkedinUrl,
            githubUrl,
            scholarUrl,
            skills,
            experience,
            accountType,
            universityEmail,
            graduationProject,
            postgraduateResearch,
            itiTraining,
            ntiTraining,
            internships,
            courses,
            personalProjects,
            extraData,
        } = req.body;

        const universityEmailError =
            validateOptionalUniversityEmail(universityEmail);
        if (universityEmailError) {
            return res.status(422).json({
                success: false,
                message: universityEmailError,
                fieldErrors: { universityEmail: universityEmailError },
            });
        }

        const newProfile = await db.profile.create({
            data: {
                userId,
                firstName,
                lastName,
                gender,
                country,
                governorate,
                university,
                faculty,
                department,
                graduationYear: graduationYear ? Number(graduationYear) : null,
                linkedinUrl,
                githubUrl,
                scholarUrl,
                skills,
                experience,
                accountType,
                universityEmail,
                graduationProject,
                postgraduateResearch,
                itiTraining,
                ntiTraining,
                internships,
                courses,
                personalProjects,
                extraData,
            },
        });

        return res.status(201).json({
            success: true,
            message: "Profile created successfully",
            data: newProfile,
        });
    } catch (error) {
        if (error.code === "P2002") {
            return res.status(409).json({
                success: false,
                message: "Profile already exists. Use update instead.",
            });
        }
        console.error("createProfileController error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to create profile",
            error: error.message,
        });
    }
};

//  Update 
export const updateProfileController = async (req, res) => {
    try {
        const userId = req.user.id;
        const {
            firstName,
            lastName,
            gender,
            country,
            governorate,
            university,
            faculty,
            department,
            graduationYear,
            linkedinUrl,
            githubUrl,
            scholarUrl,
            skills,
            experience,
            accountType,
            universityEmail,
            graduationProject,
            postgraduateResearch,
            itiTraining,
            ntiTraining,
            internships,
            courses,
            personalProjects,
            extraData,
        } = req.body;

        const universityEmailError =
            validateOptionalUniversityEmail(universityEmail);
        if (universityEmailError) {
            return res.status(422).json({
                success: false,
                message: universityEmailError,
                fieldErrors: { universityEmail: universityEmailError },
            });
        }

        const updatedProfile = await db.profile.update({
            where: { userId },
            data: {
                firstName,
                lastName,
                gender,
                country,
                governorate,
                university,
                faculty,
                department,
                graduationYear:
                    graduationYear === null
                        ? null
                        : graduationYear !== undefined
                            ? Number(graduationYear)
                            : undefined,
                linkedinUrl,
                githubUrl,
                scholarUrl,
                skills,
                experience,
                accountType,
                universityEmail,
                graduationProject,
                postgraduateResearch,
                itiTraining,
                ntiTraining,
                internships,
                courses,
                personalProjects,
                extraData,
            },
        });

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: updatedProfile,
        });
    } catch (error) {

        if (error.code === "P2025") {
            return res.status(404).json({
                success: false,
                message: "Profile not found",
            });
        }
        console.error("updateProfileController error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update profile",
        });
    }
};


export const getProfileController = async (req, res) => {
    try {
        const userId = req.user.id;

        const profile = await db.profile.findUnique({
            where: { userId },
        });

        if (!profile) {
            return res.status(404).json({
                success: false,
                message: "Profile not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Profile fetched successfully",
            data: profile,
        });

    } catch (error) {
        console.error("getProfileController error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch profile",
            error: error.message,
        });
    }
};


export const deleteProfileController = async (req, res) => {
    const id = req.params.id;
    const requesterId = req.user.id;

    if (id !== requesterId) {
        throw new ForbiddenError("You can only delete your own profile.");
    }

    // Read cvStoragePath before deleting the DB row so storage cleanup happens AFTER commit
    const existing = await db.profile.findUnique({
        where: { userId: id },
        select: { cvStoragePath: true },
    });

    if (!existing) {
        throw new NotFoundError("Profile not found");
    }

    await db.profile.delete({
        where: { userId: id },
    });

    if (existing.cvStoragePath && isOwnedCvPath(id, existing.cvStoragePath)) {
        try {
            await storageService.deleteUserCv(existing.cvStoragePath);
        } catch (storageError) {
            console.warn(
                "[deleteProfileController] Profile deleted, but CV storage cleanup failed:",
                storageError instanceof Error
                    ? storageError.message
                    : "unknown error",
            );
        }
    }

    return res.status(200).json({
        success: true,
        message: "Profile deleted successfully",
    });
};

/**
 * POST /api/profile/cv
 * Uploads a CV to the private Supabase Storage bucket at `cvs/<userId>/cv.<ext>`.
 * Note: Signup/profile upload accepts PDF and DOCX (for autofill & download),
 * while `?purpose=preview` strictly requires PDF only.
 */
export const uploadProfileCvController = async (req, res) => {
    const userId = req.user.id;
    if (!req.file?.buffer) {
        throw new ValidationError("Choose a CV file to upload.");
    }

    const requirePdf = req.query.purpose === "preview";
    const validated = validateCvUpload(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype,
        { requirePdf },
    );

    const existingProfile = await db.profile.findUnique({
        where: { userId },
        select: { userId: true, cvStoragePath: true },
    });

    const metadata = await storageService.uploadUserCv(
        userId,
        req.file.buffer,
        validated,
        existingProfile?.cvStoragePath,
    );

    if (existingProfile) {
        await db.profile.update({
            where: { userId },
            data: {
                cvStoragePath: metadata.cvStoragePath,
                cvFileName: metadata.cvFileName,
                cvMimeType: metadata.cvMimeType,
                cvUpdatedAt: metadata.cvUpdatedAt,
            },
        });
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
        success: true,
        message: "CV uploaded successfully",
        data: {
            cvStoragePath: metadata.cvStoragePath,
            cvFileName: metadata.cvFileName,
            cvMimeType: metadata.cvMimeType,
            cvUpdatedAt: metadata.cvUpdatedAt.toISOString(),
            previewable: metadata.cvMimeType === PDF_MIME_TYPE,
        },
    });
};

/**
 * GET /api/profile/cv
 * Returns a short-lived (5-minute) signed URL for the authenticated user's own CV.
 * `?mode=preview` (default) strictly enforces PDF-only and rejects DOCX with 415.
 * `?mode=download` returns a signed download URL for both PDF and DOCX.
 */
export const getProfileCvController = async (req, res) => {
    const userId = req.user.id;
    const mode = req.query.mode === "download" ? "download" : "preview";

    const profile = await db.profile.findUnique({
        where: { userId },
        select: {
            cvStoragePath: true,
            cvFileName: true,
            cvMimeType: true,
            cvUpdatedAt: true,
        },
    });

    if (!profile?.cvStoragePath) {
        throw new NotFoundError("No CV uploaded for this profile.");
    }

    if (!isOwnedCvPath(userId, profile.cvStoragePath)) {
        throw new ForbiddenError("You do not have access to this CV.");
    }

    const isPdf = profile.cvMimeType === PDF_MIME_TYPE;
    if (mode === "preview" && !isPdf) {
        throw new UnsupportedPreviewError();
    }

    const { signedUrl, expiresIn } = await storageService.createCvSignedUrl(
        profile.cvStoragePath,
        mode === "download"
            ? { downloadFileName: profile.cvFileName ?? undefined }
            : undefined,
    );

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
        success: true,
        data: {
            url: signedUrl,
            fileName: profile.cvFileName,
            mimeType: profile.cvMimeType,
            updatedAt: profile.cvUpdatedAt?.toISOString() ?? null,
            previewable: isPdf,
            expiresIn,
        },
    });
};

/**
 * GET /api/profile/cv/status
 * Verifies that the authenticated user's saved CV actually exists and is accessible
 * in private Supabase Storage (never trusting the DB metadata column alone).
 */
export const getProfileCvStatusController = async (req, res) => {
    const userId = req.user.id;

    const profile = await db.profile.findUnique({
        where: { userId },
        select: {
            cvStoragePath: true,
            cvFileName: true,
            cvMimeType: true,
            cvUpdatedAt: true,
        },
    });

    res.setHeader("Cache-Control", "no-store");

    if (!profile?.cvStoragePath || !isOwnedCvPath(userId, profile.cvStoragePath)) {
        return res.status(200).json({
            success: true,
            data: { available: false },
        });
    }

    const exists = await storageService.checkCvExists(profile.cvStoragePath);
    if (!exists) {
        return res.status(200).json({
            success: true,
            data: { available: false },
        });
    }

    return res.status(200).json({
        success: true,
        data: {
            available: true,
            fileName: profile.cvFileName,
            mimeType: profile.cvMimeType,
            updatedAt: profile.cvUpdatedAt?.toISOString() ?? null,
        },
    });
};