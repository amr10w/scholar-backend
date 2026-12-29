import axios from "axios";
import { ApiError, api, type ApiResponse } from "@/src/lib/api-client";
import {
  classifyProfileError,
  normalizeProfile,
  ProfileApiError,
} from "@/src/features/profile/profile.api";
import type {
  UploadedCvMetadata,
  UserProfile,
} from "@/src/features/profile/profile.type";
import type { PublicRegistrationSchema } from "./register.types";

export class StaleRegistrationSchemaError extends ProfileApiError {
  constructor(
    message: string,
    readonly currentSchema: PublicRegistrationSchema,
  ) {
    super(409, message, "conflict");
    this.name = "StaleRegistrationSchemaError";
  }
}

let inflightSchemaRequest: Promise<PublicRegistrationSchema> | null = null;

export function resetRegistrationSchemaCacheForTests() {
  inflightSchemaRequest = null;
}

/**
 * Fetches the canonical registration schema from `GET /api/registration/schema`.
 * Deduplicates concurrent requests (e.g. React StrictMode double-mount).
 */
export async function fetchRegistrationSchema(
  force = false,
): Promise<PublicRegistrationSchema> {
  if (!force && inflightSchemaRequest) {
    return inflightSchemaRequest;
  }
  const request = api
    .get<ApiResponse<PublicRegistrationSchema>>("/registration/schema")
    .then(({ data }) => {
      if (!data?.data?.schemaVersion || !Array.isArray(data.data.fields)) {
        throw new ProfileApiError(
          500,
          "Registration form configuration was invalid. Please refresh and try again.",
          "server",
        );
      }
      return data.data;
    })
    .catch((cause) => {
      if (axios.isCancel(cause)) throw cause;
      throw classifyProfileError(cause);
    })
    .finally(() => {
      if (inflightSchemaRequest === request) {
        inflightSchemaRequest = null;
      }
    });

  inflightSchemaRequest = request;
  return request;
}

/**
 * Submits Step 2 profile data with the `schemaVersion` it was rendered with.
 * Throws `StaleRegistrationSchemaError` with the latest schema when the server returns `409 STALE_SCHEMA`.
 */
export async function submitRegistrationProfile(
  schemaVersion: string,
  data: Record<string, unknown>,
  cvMetadata?: UploadedCvMetadata | null,
): Promise<UserProfile> {
  try {
    const body: Record<string, unknown> = { schemaVersion, data };
    if (cvMetadata) {
      body.cvMetadata = {
        cvStoragePath: cvMetadata.cvStoragePath,
        cvFileName: cvMetadata.cvFileName,
        cvMimeType: cvMetadata.cvMimeType,
        cvUpdatedAt: cvMetadata.cvUpdatedAt,
      };
    }
    const res = await api.post<ApiResponse<unknown>>(
      "/registration/profile",
      body,
    );
    return normalizeProfile(res.data?.data);
  } catch (cause) {
    if (axios.isCancel(cause)) throw cause;

    if (cause instanceof StaleRegistrationSchemaError) {
      throw cause;
    }

    if (
      cause instanceof ApiError &&
      cause.status === 409 &&
      cause.code === "STALE_SCHEMA"
    ) {
      const freshSchema = await fetchRegistrationSchema(true);
      throw new StaleRegistrationSchemaError(
        cause.message ||
          "The registration form was updated. Your entries were preserved — please review and submit again.",
        freshSchema,
      );
    }

    throw classifyProfileError(cause);
  }
}

/**
 * Derives a clean initial display name from an email address to satisfy Better Auth's
 * required `name` field on Step 1 before Step 2 writes the user's real First + Last name.
 */
export function deriveInitialNameFromEmail(email: string): string {
  const local = email.trim().split("@")[0] ?? "";
  const words = local
    .replace(/[._+-]+/g, " ")
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  return words.length > 0 ? words.join(" ") : "Scholar Member";
}
