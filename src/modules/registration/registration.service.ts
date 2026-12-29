import { z } from "zod";
import { db } from "../../db/db_config.js";
import { BaseError } from "../../lib/error/BaseError.js";
import { ConflictError } from "../../lib/error/index.js";
import {
	DOCX_MIME_TYPE,
	isOwnedCvPath,
	PDF_MIME_TYPE,
} from "../storage/storage.service.js";
import {
	compileRegistrationStepSchema,
	isFieldVisible,
} from "./registration.compiler.js";
import {
	ALLOWED_ACCOUNT_TYPES,
	REGISTRATION_SCHEMA_CONFIG,
	toPublicRegistrationSchema,
	type AllowedAccountType,
} from "./registration.config.js";
import type {
	PublicRegistrationSchema,
	RegistrationSchemaConfig,
} from "./registration.types.js";

export class StaleSchemaError extends BaseError {
	statusCode = 409;
	code = "STALE_SCHEMA";
	constructor(
		public message: string,
		private readonly currentSchema: PublicRegistrationSchema,
	) {
		super(message);
	}

	override toResponse() {
		return {
			success: false,
			status: "error",
			code: this.code,
			message: this.message,
			currentSchema: this.currentSchema,
		};
	}
}

export class RegistrationValidationError extends BaseError {
	statusCode = 422;
	code = "VALIDATION_ERROR";
	constructor(
		public message: string,
		private readonly fieldErrors: Record<string, string>,
	) {
		super(message);
	}

	override toResponse() {
		return {
			success: false,
			status: "error",
			code: this.code,
			message: this.message,
			fieldErrors: this.fieldErrors,
		};
	}
}

const cvMetadataSchema = z
	.object({
		cvStoragePath: z.string().min(1).max(300),
		cvFileName: z.string().min(1).max(200),
		cvMimeType: z.enum([PDF_MIME_TYPE, DOCX_MIME_TYPE]),
		cvUpdatedAt: z.string().datetime().optional(),
	})
	.optional();

export const registrationProfileRequestSchema = z.object({
	schemaVersion: z.string().min(1, "Schema version is required.").max(100),
	data: z.record(z.string(), z.unknown()),
	cvMetadata: cvMetadataSchema,
});

export type RegistrationProfileRequest = z.infer<
	typeof registrationProfileRequestSchema
>;

export function mapAccountTypeToUserRole(
	accountType: unknown,
): "student" | "graduate" {
	if (accountType === "graduate" || accountType === "industry") {
		return "graduate";
	}
	return "student";
}

export function isAllowedAccountType(
	value: unknown,
): value is AllowedAccountType {
	return (
		typeof value === "string" &&
		(ALLOWED_ACCOUNT_TYPES as readonly string[]).includes(value)
	);
}

function cleanScalarForStorage(
	type: string,
	raw: unknown,
): unknown {
	if (type === "boolean") return Boolean(raw);
	if (type === "year" || type === "number") {
		if (raw === undefined || raw === null || raw === "") return null;
		const num = typeof raw === "number" ? raw : Number(String(raw).trim());
		return Number.isInteger(num) ? num : null;
	}
	if (type === "tags" || type === "multi-select") {
		if (!Array.isArray(raw)) return [];
		const seen = new Set<string>();
		const out: string[] = [];
		for (const item of raw) {
			if (typeof item !== "string") continue;
			const t = item.trim();
			if (!t) continue;
			const k = t.toLowerCase();
			if (!seen.has(k)) {
				seen.add(k);
				out.push(t);
			}
		}
		return out;
	}
	if (type === "repeatable-group") {
		if (!Array.isArray(raw)) return [];
		return raw
			.filter(
				(row): row is Record<string, unknown> =>
					Boolean(row) && typeof row === "object" && !Array.isArray(row),
			)
			.map((row) => {
				const cleaned: Record<string, unknown> = {};
				for (const [k, v] of Object.entries(row)) {
					if (typeof v === "string") {
						const trimmed = v.trim();
						if (trimmed) cleaned[k] = trimmed;
					} else if (Array.isArray(v)) {
						cleaned[k] = v
							.filter((x): x is string => typeof x === "string")
							.map((x) => x.trim())
							.filter(Boolean);
					} else if (typeof v === "boolean" || typeof v === "number") {
						cleaned[k] = v;
					}
				}
				return cleaned;
			})
			.filter((row) =>
				Object.entries(row).some(
					([, v]) =>
						(typeof v === "string" && v.length > 0) ||
						(Array.isArray(v) && v.length > 0) ||
						typeof v === "number",
				),
			);
	}
	if (typeof raw === "string") {
		const trimmed = raw.trim();
		return trimmed ? trimmed : null;
	}
	return null;
}

export function buildProfilePersistencePayload(
	config: RegistrationSchemaConfig,
	inputData: Record<string, unknown>,
): Record<string, unknown> {
	const sectionsById = new Map(config.sections.map((s) => [s.id, s]));
	const profileData: Record<string, unknown> = {};
	const jsonBuckets: Record<string, Record<string, unknown>> = {};

	const step2Fields = config.fields.filter((f) => f.step === 2);

	for (const field of step2Fields) {
		if (!isFieldVisible(field, inputData, sectionsById)) continue;
		const cleaned = cleanScalarForStorage(field.type, inputData[field.name]);
		const target = field.persistence;

		if (target.kind === "transient" || target.kind === "auth") continue;

		if (target.kind === "column") {
			profileData[target.column] = cleaned;
			continue;
		}

		if (target.kind === "json") {
			if (!jsonBuckets[target.column]) {
				jsonBuckets[target.column] = {};
			}
			if (target.nestedGroup) {
				const existing =
					(jsonBuckets[target.column][target.nestedGroup] as
						| Record<string, unknown>
						| undefined) ?? {};
				existing[target.key] = cleaned;
				jsonBuckets[target.column][target.nestedGroup] = existing;
			} else {
				jsonBuckets[target.column][target.key] = cleaned;
			}
		}
	}

	// Record server-side terms acceptance timestamp in extraData
	if (!jsonBuckets.extraData) jsonBuckets.extraData = {};
	jsonBuckets.extraData.termsAcceptedAt = new Date().toISOString();
	jsonBuckets.extraData.schemaVersion = config.schemaVersion;

	for (const [col, bucket] of Object.entries(jsonBuckets)) {
		if (Object.keys(bucket).length > 0) {
			profileData[col] = bucket;
		}
	}

	return profileData;
}

export function extractFieldErrors(
	error: z.ZodError,
): Record<string, string> {
	const fieldErrors: Record<string, string> = {};
	for (const issue of error.issues) {
		const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
		if (!fieldErrors[key]) {
			fieldErrors[key] = issue.message;
		}
	}
	return fieldErrors;
}

export async function completeRegistrationProfile(
	userId: string,
	request: RegistrationProfileRequest,
	config: RegistrationSchemaConfig = REGISTRATION_SCHEMA_CONFIG,
) {
	if (request.schemaVersion !== config.schemaVersion) {
		throw new StaleSchemaError(
			"The registration form has been updated. Your entries were preserved — please review and submit again.",
			toPublicRegistrationSchema(config),
		);
	}

	const step2Schema = compileRegistrationStepSchema(config, 2);
	const parsed = step2Schema.safeParse(request.data);
	if (!parsed.success) {
		throw new RegistrationValidationError(
			"Please fix the highlighted fields to complete your profile.",
			extractFieldErrors(parsed.error),
		);
	}

	const profileFields = buildProfilePersistencePayload(config, parsed.data);
	const firstName = String(profileFields.firstName ?? "").trim();
	const lastName = String(profileFields.lastName ?? "").trim();
	const fullName = `${firstName} ${lastName}`.trim();
	const safeRole = mapAccountTypeToUserRole(profileFields.accountType);

	const cvMeta =
		request.cvMetadata && isOwnedCvPath(userId, request.cvMetadata.cvStoragePath)
			? {
					cvStoragePath: request.cvMetadata.cvStoragePath,
					cvFileName: request.cvMetadata.cvFileName,
					cvMimeType: request.cvMetadata.cvMimeType,
					cvUpdatedAt: request.cvMetadata.cvUpdatedAt
						? new Date(request.cvMetadata.cvUpdatedAt)
						: new Date(),
				}
			: {};

	try {
		const created = await db.$transaction(async (tx) => {
			const profile = await tx.profile.create({
				data: {
					userId,
					firstName,
					lastName,
					...profileFields,
					...cvMeta,
				} as any,
			});

			await tx.user.update({
				where: { id: userId },
				data: {
					...(fullName ? { name: fullName } : {}),
					role: safeRole,
				},
			});

			return profile;
		});

		return created;
	} catch (error: unknown) {
		const code =
			typeof error === "object" && error !== null && "code" in error
				? (error as { code?: string }).code
				: undefined;
		if (code === "P2002") {
			throw new ConflictError("Profile already exists. Use update instead.");
		}
		throw error;
	}
}
