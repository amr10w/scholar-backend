import axios from "axios";
import { safeExternalUrl } from "@/src/components/catalog/CatalogDetails";
import { ApiError, api, type ApiResponse } from "@/src/lib/api-client";
import {
  cvToProfileSuggestions,
  cvToRegistrationAutofill,
  type RegistrationCvAutofill,
} from "./cv-autofill";
import type {
  CreateProfileInput,
  CvSignedUrlResponse,
  ProfileAccountType,
  ProfileCourseEntry,
  ProfileErrorKind,
  ProfileExperienceEntry,
  ProfileGraduationProject,
  ProfileInternshipEntry,
  ProfilePersonalProjectEntry,
  ProfilePostgradDegree,
  ProfilePostgraduateResearch,
  ProfileTrainingInfo,
  UpdateProfileInput,
  UploadedCvMetadata,
  UserProfile,
} from "./profile.type";

export class ProfileApiError extends ApiError {
  constructor(
    status: number,
    message: string,
    readonly kind: ProfileErrorKind,
    fieldErrors?: Record<string, string>,
    retryAfterSeconds?: number | null,
  ) {
    super(status, message, undefined, fieldErrors, retryAfterSeconds);
    this.name = "ProfileApiError";
  }
}

function cleanString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function normalizeSkills(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return [
      ...new Set(
        raw
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    ];
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return normalizeSkills(parsed);
    } catch {
      return [
        ...new Set(
          raw
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ];
    }
  }
  return [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is string => typeof x === "string")
    .map((x) => x.trim())
    .filter(Boolean);
}

function normalizeAccountType(raw: unknown): ProfileAccountType | null {
  if (raw === "student" || raw === "graduate" || raw === "industry") {
    return raw;
  }
  return null;
}

function normalizeExperienceEntries(raw: unknown): ProfileExperienceEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .map((item) => ({
      company: cleanString(item.company) ?? "",
      title: cleanString(item.title) ?? "",
      email: cleanString(item.email) ?? undefined,
      startDate: cleanString(item.startDate) ?? undefined,
      stillWorking:
        typeof item.stillWorking === "boolean" ? item.stillWorking : undefined,
      endDate: cleanString(item.endDate) ?? undefined,
      domains: normalizeStringArray(item.domains),
    }))
    .filter((e) => Boolean(e.company || e.title));
}

function normalizeInternships(raw: unknown): ProfileInternshipEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .map((item) => ({
      companyName: cleanString(item.companyName) ?? "",
      startDate: cleanString(item.startDate) ?? undefined,
      endDate: cleanString(item.endDate) ?? undefined,
      domain: cleanString(item.domain) ?? undefined,
      supervisorName: cleanString(item.supervisorName) ?? undefined,
    }))
    .filter((i) => Boolean(i.companyName || i.domain));
}

function normalizeCourses(raw: unknown): ProfileCourseEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .map((item) => ({
      courseName: cleanString(item.courseName) ?? "",
      platform: cleanString(item.platform) ?? undefined,
      startDate: cleanString(item.startDate) ?? undefined,
      endDate: cleanString(item.endDate) ?? undefined,
      domain: cleanString(item.domain) ?? undefined,
      projectTitle: cleanString(item.projectTitle) ?? undefined,
      githubUrl: safeExternalUrl(cleanString(item.githubUrl)) ?? undefined,
      details: cleanString(item.details) ?? undefined,
    }))
    .filter((c) => Boolean(c.courseName || c.platform));
}

function normalizePersonalProjects(raw: unknown): ProfilePersonalProjectEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .map((item) => ({
      projectTitle: cleanString(item.projectTitle) ?? "",
      githubUrl: safeExternalUrl(cleanString(item.githubUrl)) ?? undefined,
      domain: cleanString(item.domain) ?? undefined,
      details: cleanString(item.details) ?? undefined,
    }))
    .filter((p) => Boolean(p.projectTitle || p.details));
}

function normalizeTraining(raw: unknown): ProfileTrainingInfo | null {
  if (!isRecord(raw)) return null;
  const active = Boolean(raw.active);
  const track = cleanString(raw.track) ?? undefined;
  const startDate = cleanString(raw.startDate) ?? undefined;
  const endDate = cleanString(raw.endDate) ?? undefined;
  if (!active && !track && !startDate && !endDate) return null;
  return { active, track, startDate, endDate };
}

function normalizeGraduationProject(
  raw: unknown,
): ProfileGraduationProject | null {
  if (!isRecord(raw)) return null;
  const title = cleanString(raw.title) ?? undefined;
  const domain = cleanString(raw.domain) ?? undefined;
  const supervisor1 = cleanString(raw.supervisor1) ?? undefined;
  const details = cleanString(raw.details) ?? undefined;
  if (!title && !domain && !supervisor1 && !details) return null;
  const rawYear = raw.graduationYear;
  const graduationYear =
    typeof rawYear === "number" && Number.isInteger(rawYear) ? rawYear : null;
  const rawPeers = raw.peers;
  const peers =
    typeof rawPeers === "number" && Number.isInteger(rawPeers)
      ? rawPeers
      : null;
  return {
    title,
    university: cleanString(raw.university) ?? undefined,
    graduationYear,
    domain,
    link: safeExternalUrl(cleanString(raw.link)) ?? undefined,
    supervisor1,
    supervisor2: cleanString(raw.supervisor2) ?? undefined,
    peers,
    sponsored: typeof raw.sponsored === "boolean" ? raw.sponsored : undefined,
    companyName: cleanString(raw.companyName) ?? undefined,
    companyMentor: cleanString(raw.companyMentor) ?? undefined,
    details,
  };
}

function normalizePostgradDegree(raw: unknown): ProfilePostgradDegree | null {
  if (!isRecord(raw)) return null;
  const active = Boolean(raw.active);
  const thesisTitle = cleanString(raw.thesisTitle) ?? undefined;
  const university = cleanString(raw.university) ?? undefined;
  const department = cleanString(raw.department) ?? undefined;
  if (!active && !thesisTitle && !university && !department) return null;
  const status =
    raw.status === "in_progress" || raw.status === "completed"
      ? raw.status
      : "";
  const supervisors = Array.isArray(raw.supervisors)
    ? raw.supervisors
        .filter(isRecord)
        .map((s) => ({
          name: cleanString(s.name) ?? undefined,
          email: cleanString(s.email) ?? undefined,
        }))
        .filter((s) => Boolean(s.name || s.email))
    : [];
  return {
    active,
    status,
    thesisTitle,
    keywords: normalizeStringArray(raw.keywords),
    researchArea: cleanString(raw.researchArea) ?? undefined,
    university,
    department,
    supervisors,
  };
}

function normalizePostgraduateResearch(
  raw: unknown,
): ProfilePostgraduateResearch | null {
  if (!isRecord(raw)) return null;
  const masters = normalizePostgradDegree(raw.masters);
  const phd = normalizePostgradDegree(raw.phd);
  if (!masters && !phd) return null;
  return { masters, phd };
}

function normalizeExperience(raw: unknown): string | null {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed ? trimmed : null;
  }
  if (Array.isArray(raw)) {
    // Structured experience objects are handled via `experienceEntries`
    if (raw.some(isRecord)) return null;
    const joined = raw
      .map((item) =>
        typeof item === "string" ? item.trim() : JSON.stringify(item),
      )
      .filter(Boolean)
      .join("\n");
    return joined || null;
  }
  if (raw && typeof raw === "object") {
    const text = JSON.stringify(raw);
    return text === "{}" ? null : text;
  }
  return null;
}

export function normalizeProfile(raw: unknown): UserProfile {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const rawYear = obj.graduationYear;
  const graduationYear =
    typeof rawYear === "number" &&
    Number.isInteger(rawYear) &&
    rawYear >= 1950 &&
    rawYear <= 2040
      ? rawYear
      : typeof rawYear === "string" && /^\d{4}$/.test(rawYear.trim())
        ? Number(rawYear.trim())
        : null;

  const experienceEntries = normalizeExperienceEntries(obj.experience);
  const courses = normalizeCourses(obj.courses);
  const internships = normalizeInternships(obj.internships);
  const personalProjects = normalizePersonalProjects(obj.personalProjects);

  return {
    userId: typeof obj.userId === "string" ? obj.userId : String(obj.userId ?? ""),
    firstName: cleanString(obj.firstName) ?? "",
    lastName: cleanString(obj.lastName) ?? "",
    gender: cleanString(obj.gender),
    country: cleanString(obj.country),
    governorate: cleanString(obj.governorate),
    university: cleanString(obj.university),
    faculty: cleanString(obj.faculty),
    department: cleanString(obj.department),
    graduationYear,
    linkedinUrl: safeExternalUrl(cleanString(obj.linkedinUrl)),
    githubUrl: safeExternalUrl(cleanString(obj.githubUrl)),
    scholarUrl: safeExternalUrl(cleanString(obj.scholarUrl)),
    skills: normalizeSkills(obj.skills),
    experience: normalizeExperience(obj.experience),
    ...(experienceEntries.length > 0 ? { experienceEntries } : {}),
    ...(normalizeAccountType(obj.accountType)
      ? { accountType: normalizeAccountType(obj.accountType) }
      : {}),
    ...(cleanString(obj.universityEmail)
      ? { universityEmail: cleanString(obj.universityEmail) }
      : {}),
    ...(normalizeGraduationProject(obj.graduationProject)
      ? { graduationProject: normalizeGraduationProject(obj.graduationProject) }
      : {}),
    ...(normalizePostgraduateResearch(obj.postgraduateResearch)
      ? {
          postgraduateResearch: normalizePostgraduateResearch(
            obj.postgraduateResearch,
          ),
        }
      : {}),
    ...(normalizeTraining(obj.itiTraining)
      ? { itiTraining: normalizeTraining(obj.itiTraining) }
      : {}),
    ...(normalizeTraining(obj.ntiTraining)
      ? { ntiTraining: normalizeTraining(obj.ntiTraining) }
      : {}),
    ...(internships.length > 0 ? { internships } : {}),
    ...(courses.length > 0 ? { courses } : {}),
    ...(personalProjects.length > 0 ? { personalProjects } : {}),
    ...(isRecord(obj.extraData) ? { extraData: obj.extraData } : {}),
    ...(cleanString(obj.cvStoragePath)
      ? { cvStoragePath: cleanString(obj.cvStoragePath) }
      : {}),
    ...(cleanString(obj.cvFileName)
      ? { cvFileName: cleanString(obj.cvFileName) }
      : {}),
    ...(cleanString(obj.cvMimeType)
      ? { cvMimeType: cleanString(obj.cvMimeType) }
      : {}),
    ...(cleanString(obj.cvUpdatedAt)
      ? { cvUpdatedAt: cleanString(obj.cvUpdatedAt) }
      : {}),
  };
}

export function classifyProfileError(cause: unknown): ProfileApiError {
  if (cause instanceof ProfileApiError) return cause;
  if (cause instanceof ApiError) {
    if (cause.status === 0) {
      return new ProfileApiError(
        0,
        "Unable to reach the server. Check your connection and try again.",
        "network",
      );
    }
    if (cause.status === 401) {
      return new ProfileApiError(
        401,
        "Your session has expired. Please sign in again.",
        "unauthorized",
      );
    }
    if (cause.status === 403) {
      return new ProfileApiError(
        403,
        "You do not have permission to perform this action.",
        "forbidden",
      );
    }
    if (cause.status === 404) {
      return new ProfileApiError(404, "Profile not found.", "not_found");
    }
    if (cause.status === 409) {
      return new ProfileApiError(
        409,
        cause.message || "A profile already exists for this account.",
        "conflict",
      );
    }
    if (cause.status === 429) {
      const wait = cause.retryAfterSeconds
        ? ` Please wait ${cause.retryAfterSeconds} seconds and try again.`
        : " Please wait a moment and try again.";
      return new ProfileApiError(
        429,
        `Too many requests.${wait}`,
        "rate_limited",
        undefined,
        cause.retryAfterSeconds,
      );
    }
    if (cause.status === 400 || cause.status === 422) {
      return new ProfileApiError(
        cause.status,
        cause.message || "Please check your profile fields and try again.",
        "validation",
        cause.fieldErrors,
      );
    }
    if ((cause.status === 502 || cause.status === 503) && cause.message) {
      return new ProfileApiError(cause.status, cause.message, "server");
    }
    if (cause.status >= 500) {
      return new ProfileApiError(
        cause.status,
        "The profile service encountered an error. Please try again shortly.",
        "server",
      );
    }
    return new ProfileApiError(
      cause.status,
      cause.message || "Profile request failed.",
      "unknown",
      cause.fieldErrors,
    );
  }
  return new ProfileApiError(
    0,
    cause instanceof Error && cause.message
      ? cause.message
      : "Something went wrong. Please try again.",
    "unknown",
  );
}

/**
 * Fetches the signed-in user's profile via `GET /api/profile`.
 * Returns `null` when the backend responds `404` (no profile created yet).
 */
export async function fetchMyProfile(
  signal?: AbortSignal,
): Promise<UserProfile | null> {
  try {
    const { data } = await api.get<ApiResponse<unknown>>("/profile", { signal });
    if (!data?.data) return null;
    return normalizeProfile(data.data);
  } catch (cause) {
    if (axios.isCancel(cause)) throw cause;
    const classified = classifyProfileError(cause);
    if (classified.kind === "not_found") return null;
    throw classified;
  }
}

/** Creates the signed-in user's profile via `POST /api/profile`. Never sends userId or role. */
export async function createMyProfile(
  input: CreateProfileInput,
): Promise<UserProfile> {
  try {
    const { data } = await api.post<ApiResponse<unknown>>("/profile", input);
    return normalizeProfile(data?.data);
  } catch (cause) {
    if (axios.isCancel(cause)) throw cause;
    throw classifyProfileError(cause);
  }
}

export async function parseProfileCv(file: File, signal: AbortSignal) {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.postForm<ApiResponse<unknown>>("/users/cv_parser", form, {
    signal,
    timeout: 35_000,
  });
  return cvToProfileSuggestions(data?.data);
}

export async function parseRegistrationCv(
  file: File,
  signal: AbortSignal,
): Promise<RegistrationCvAutofill> {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.postForm<ApiResponse<unknown>>("/users/cv_parser", form, {
    signal,
    timeout: 35_000,
  });
  return cvToRegistrationAutofill(data?.data);
}

/**
 * Verifies with the backend whether the authenticated user's saved CV
 * actually exists and is accessible in private storage.
 */
export async function fetchMyCvAvailability(
  signal?: AbortSignal,
): Promise<{
  available: boolean;
  fileName?: string | null;
  mimeType?: string | null;
  updatedAt?: string | null;
}> {
  try {
    const { data } = await api.get<
      ApiResponse<{
        available: boolean;
        fileName?: string | null;
        mimeType?: string | null;
        updatedAt?: string | null;
      }>
    >("/profile/cv/status", { signal });
    return data?.data ?? { available: false };
  } catch (cause) {
    if (axios.isCancel(cause)) throw cause;
    return { available: false };
  }
}

/** Parses the authenticated user's existing CV on the server without re-uploading. */
export async function parseExistingProfileCv(signal: AbortSignal) {
  const { data } = await api.post<ApiResponse<unknown>>(
    "/users/cv_parser/existing",
    undefined,
    {
      signal,
      timeout: 35_000,
    },
  );
  return cvToProfileSuggestions(data?.data);
}

/** Parses the authenticated user's existing CV for registration autofill without re-uploading. */
export async function parseExistingRegistrationCv(
  signal: AbortSignal,
): Promise<RegistrationCvAutofill> {
  const { data } = await api.post<ApiResponse<unknown>>(
    "/users/cv_parser/existing",
    undefined,
    {
      signal,
      timeout: 35_000,
    },
  );
  return cvToRegistrationAutofill(data?.data);
}

/** Uploads a PDF or DOCX CV to the private Supabase Storage bucket via `POST /api/profile/cv`. */
export async function uploadMyCv(
  file: File,
  signal?: AbortSignal,
): Promise<UploadedCvMetadata> {
  try {
    const form = new FormData();
    form.append("file", file);
    const { data } = await api.postForm<ApiResponse<UploadedCvMetadata>>(
      "/profile/cv",
      form,
      { signal, timeout: 30_000 },
    );
    return data.data;
  } catch (cause) {
    if (axios.isCancel(cause)) throw cause;
    throw classifyProfileError(cause);
  }
}

/** Fetches a short-lived (5-minute) signed URL for previewing (PDF only) or downloading the user's CV. */
export async function fetchMyCvSignedUrl(
  mode: "preview" | "download" = "preview",
  signal?: AbortSignal,
): Promise<CvSignedUrlResponse> {
  try {
    const { data } = await api.get<ApiResponse<CvSignedUrlResponse>>(
      `/profile/cv?mode=${mode}`,
      { signal },
    );
    return data.data;
  } catch (cause) {
    if (axios.isCancel(cause)) throw cause;
    throw classifyProfileError(cause);
  }
}

/** Updates only changed fields on the signed-in user's profile via `PATCH /api/profile`. */
export async function updateMyProfile(
  changes: UpdateProfileInput,
): Promise<UserProfile> {
  try {
    const { data } = await api.patch<ApiResponse<unknown>>("/profile", changes);
    return normalizeProfile(data?.data);
  } catch (cause) {
    if (axios.isCancel(cause)) throw cause;
    throw classifyProfileError(cause);
  }
}

/**
 * Deletes the signed-in user's profile row via `DELETE /api/profile/:id`.
 * Note: Backend removes ONLY the Profile record (the User account and session remain active).
 */
export async function deleteMyProfile(userId: string): Promise<void> {
  const encodedId = encodeURIComponent(userId.trim());
  if (!encodedId) {
    throw new ProfileApiError(400, "Missing profile identifier.", "validation");
  }
  try {
    await api.delete(`/profile/${encodedId}`);
  } catch (cause) {
    if (axios.isCancel(cause)) throw cause;
    throw classifyProfileError(cause);
  }
}
