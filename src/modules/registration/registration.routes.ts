import { Router, type Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import asyncHandler from "../../lib/async.handler.js";
import { auth } from "../../lib/authentication/auth.js";
import isAuthenticated from "../../middlewares/auth.js";
import { validate } from "../../middlewares/validator.js";
import type { TypedRequest } from "../../types/Request.js";
import type { AuthRequest } from "../../types/AuthRequest.js";
import {
	REGISTRATION_SCHEMA_CONFIG,
	toPublicRegistrationSchema,
} from "./registration.config.js";
import {
	completeRegistrationProfile,
	registrationProfileRequestSchema,
	type RegistrationProfileRequest,
} from "./registration.service.js";

const router = Router();

/**
 * Public, cacheable endpoint serving the canonical two-step registration schema.
 * Exposes no secrets, persistence column names, or internal implementation details.
 */
router.get(
	"/schema",
	asyncHandler(async (req, res: Response) => {
		const publicSchema = toPublicRegistrationSchema(REGISTRATION_SCHEMA_CONFIG);
		const etag = `"${publicSchema.schemaVersion}"`;

		res.setHeader("Cache-Control", "public, max-age=300");
		res.setHeader("ETag", etag);

		if (req.headers["if-none-match"] === etag) {
			return res.status(304).end();
		}

		return res.status(200).json({
			success: true,
			data: publicSchema,
		});
	}),
);

/**
 * Authenticated Step 2 registration endpoint.
 * Validates against the canonical config, enforces schemaVersion freshness,
 * persists all profile fields (including JSON/extraData), and syncs User.name + safe User.role.
 */
router.post(
	"/profile",
	isAuthenticated,
	validate(registrationProfileRequestSchema),
	asyncHandler(
		async (
			req: TypedRequest<RegistrationProfileRequest> & AuthRequest,
			res: Response,
		) => {
			const userId = req.user.id;
			const profile = await completeRegistrationProfile(
				userId,
				req.validatedData,
				REGISTRATION_SCHEMA_CONFIG,
			);

			// Refresh Better Auth session cookie cache so GET /api/auth/get-session
			// immediately reflects the real First + Last name from Step 2.
			const fullName =
				`${profile.firstName ?? ""} ${profile.lastName ?? ""}`.trim();
			if (fullName) {
				try {
					const updated = await auth.api.updateUser({
						headers: fromNodeHeaders(req.headers),
						body: { name: fullName },
						returnHeaders: true,
					});
					const setCookies = updated.headers?.getSetCookie?.() ?? [];
					if (setCookies.length > 0) {
						res.setHeader("Set-Cookie", setCookies);
					}
				} catch {
					// User.name is already updated in DB inside the transaction
				}
			}

			return res.status(201).json({
				success: true,
				message: "Profile created successfully",
				data: profile,
			});
		},
	),
);

export default router;
