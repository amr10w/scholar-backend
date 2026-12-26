import { ApiError, api, type ApiResponse, type Paginated } from "@/src/lib/api-client";
import type {
  AcademicResearcher,
  CreateResearcherInput,
  ResearcherErrorKind,
  ResearcherFacets,
  ResearcherQuery,
  ScholarAnalysisResponse,
  ScholarProfile,
  ScholarSearchResponse,
  StaffResearchPaper,
  UpdateResearcherInput,
} from "./researcher.type";
import {
  cleanName,
  fullName,
  toScholarProfile,
} from "./researcher.utils";

export const RESEARCHERS_PAGE_SIZE = 12;

export function getResearcherErrorKind(cause: unknown): ResearcherErrorKind {
  if (cause instanceof ApiError) {
    if (cause.status === 401) return "unauthorized";
    if (cause.status === 404) return "not_found";
    if (cause.status === 400 || cause.status === 422) return "validation";
    if (cause.status === 0) return "network";
    if (cause.status >= 500) return "server";
  }
  return "unknown";
}

export function isUnauthorizedError(cause: unknown): boolean {
  return getResearcherErrorKind(cause) === "unauthorized";
}

export function isNotFoundError(cause: unknown): boolean {
  return getResearcherErrorKind(cause) === "not_found";
}

function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function optionalString(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  return typeof value === "string" ? value : null;
}

/** Builds clean query params for GET /api/researchers, omitting empty values. */
export function buildResearcherParams({
  page = 1,
  limit = RESEARCHERS_PAGE_SIZE,
  sortBy,
  sortOrder,
  researcher,
  paperTitle,
  firstName,
  lastName,
  topics,
  departments,
  faculties,
  universities,
  mainTopic,
  institutionName,
  faculty,
  department,
}: ResearcherQuery = {}): Record<string, string | number | string[]> {
  const params: Record<string, string | number | string[]> = { page, limit };
  if (sortBy) params.sortBy = sortBy;
  if (sortOrder) params.sortOrder = sortOrder;

  const trimmedResearcher = nonEmpty(researcher);
  const trimmedPaperTitle = nonEmpty(paperTitle);
  const trimmedFirstName = nonEmpty(firstName);
  const trimmedLastName = nonEmpty(lastName);
  const trimmedTopic = nonEmpty(mainTopic);
  const trimmedInstitution = nonEmpty(institutionName);
  const trimmedFaculty = nonEmpty(faculty);
  const trimmedDepartment = nonEmpty(department);

  if (trimmedResearcher) params.researcher = trimmedResearcher;
  if (trimmedPaperTitle) params.paperTitle = trimmedPaperTitle;
  if (trimmedFirstName) params.firstName = trimmedFirstName;
  if (trimmedLastName) params.lastName = trimmedLastName;
  if (topics?.length) params.topics = topics;
  if (departments?.length) params.departments = departments;
  if (faculties?.length) params.faculties = faculties;
  if (universities?.length) params.universities = universities;
  if (trimmedTopic) params.mainTopic = trimmedTopic;
  if (trimmedInstitution) params.institutionName = trimmedInstitution;
  if (trimmedFaculty) params.faculty = trimmedFaculty;
  if (trimmedDepartment) params.department = trimmedDepartment;

  return params;
}

function normalizeStaffPapers(raw: unknown): StaffResearchPaper[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      id: typeof item.id === "number" ? item.id : Number(item.id) || 0,
      title: typeof item.title === "string" ? item.title : "Untitled paper",
      subtitle: typeof item.subtitle === "string" ? item.subtitle : null,
      type: typeof item.type === "string" ? item.type : null,
      journalTitle: typeof item.journalTitle === "string" ? item.journalTitle : null,
      doi: typeof item.doi === "string" ? item.doi : null,
      url: typeof item.url === "string" ? item.url : null,
      publicationYear: typeof item.publicationYear === "number" ? item.publicationYear : null,
      publicationMonth: typeof item.publicationMonth === "number" ? item.publicationMonth : null,
      publicationDay: typeof item.publicationDay === "number" ? item.publicationDay : null,
      sourceName: typeof item.sourceName === "string" ? item.sourceName : null,
      putCode: typeof item.putCode === "string" ? item.putCode : null,
    }));
}

function normalizeResearcher(raw: Partial<AcademicResearcher> | null | undefined): AcademicResearcher {
  const normalized: AcademicResearcher = {
    id: typeof raw?.id === "number" ? raw.id : Number(raw?.id) || 0,
    firstName: typeof raw?.firstName === "string" ? raw.firstName : "",
    lastName: typeof raw?.lastName === "string" ? raw.lastName : "",
    institutionName: typeof raw?.institutionName === "string" ? raw.institutionName : null,
    department: typeof raw?.department === "string" ? raw.department : null,
    affiliation: typeof raw?.affiliation === "string" ? raw.affiliation : null,
    mainTopic: typeof raw?.mainTopic === "string" ? raw.mainTopic : null,
    subtopics: raw?.subtopics ?? null,
    scholarId: typeof raw?.scholarId === "string" ? raw.scholarId : null,
    linkedinUrl: typeof raw?.linkedinUrl === "string" ? raw.linkedinUrl : null,
    createdAt: typeof raw?.createdAt === "string" ? raw.createdAt : "",
    updatedAt: typeof raw?.updatedAt === "string" ? raw.updatedAt : "",
  };

  if (typeof raw?.name === "string") normalized.name = raw.name;
  const email = optionalString(raw?.email);
  if (email !== undefined) normalized.email = email;
  const alternativeEmail = optionalString(raw?.alternativeEmail);
  if (alternativeEmail !== undefined) normalized.alternativeEmail = alternativeEmail;
  const title = optionalString(raw?.title);
  if (title !== undefined) normalized.title = title;
  const degree = optionalString(raw?.degree);
  if (degree !== undefined) normalized.degree = degree;
  if (typeof raw?.universityId === "number") normalized.universityId = raw.universityId;
  if (raw?.facultyId !== undefined) {
    normalized.facultyId = typeof raw.facultyId === "number" ? raw.facultyId : null;
  }
  const faculty = optionalString(raw?.faculty);
  if (faculty !== undefined) normalized.faculty = faculty;
  if (raw?.departmentId !== undefined) {
    normalized.departmentId = typeof raw.departmentId === "number" ? raw.departmentId : null;
  }
  if (Array.isArray(raw?.researchInterests)) {
    normalized.researchInterests = raw.researchInterests.filter(
      (item): item is string => typeof item === "string",
    );
  }
  if (raw?.citations !== undefined) {
    normalized.citations = typeof raw.citations === "number" ? raw.citations : null;
  }
  if (raw?.hIndex !== undefined) {
    normalized.hIndex = typeof raw.hIndex === "number" ? raw.hIndex : null;
  }
  const bio = optionalString(raw?.bio);
  if (bio !== undefined) normalized.bio = bio;
  if (typeof raw?.papersCount === "number") normalized.papersCount = raw.papersCount;

  const linkFields = [
    "googleScholarLink",
    "linkedInLink",
    "orcidLink",
    "scopusLink",
    "researchGateLink",
    "academiaLink",
    "universityProfileLink",
    "cvLink",
    "otherUrl",
  ] as const;
  for (const field of linkFields) {
    const val = optionalString(raw?.[field]);
    if (val !== undefined) normalized[field] = val;
  }

  const papers = normalizeStaffPapers(raw?.researchPapers);
  if (papers !== undefined) normalized.researchPapers = papers;

  return normalized;
}

export async function fetchResearchers(
  query: ResearcherQuery = {},
  signal?: AbortSignal,
): Promise<Paginated<AcademicResearcher>> {
  const params = buildResearcherParams(query);
  const { data } = await api.get<Paginated<AcademicResearcher>>("/researchers", {
    params,
    paramsSerializer: { indexes: null },
    signal,
  });

  const rows = Array.isArray(data?.data) ? data.data.map(normalizeResearcher) : [];
  const limit = data?.pagination?.limit ?? Number(params.limit);
  const total = data?.pagination?.total ?? rows.length;
  const page = data?.pagination?.page ?? Number(params.page);
  const totalPages =
    data?.pagination?.totalPages ?? (limit > 0 ? Math.ceil(total / limit) : 0);

  return {
    success: Boolean(data?.success ?? true),
    message: data?.message,
    data: rows,
    pagination: { total, page, limit, totalPages },
  };
}

export function buildResearcherFacetParams(
  query: ResearcherQuery = {},
): Record<string, string | string[]> {
  const params = buildResearcherParams({ ...query, page: undefined, limit: undefined });
  delete params.page;
  delete params.limit;
  delete params.sortBy;
  delete params.sortOrder;
  return params as Record<string, string | string[]>;
}

export async function fetchResearcherFacets(
  signal?: AbortSignal,
  query: ResearcherQuery = {},
): Promise<ResearcherFacets> {
  const { data } = await api.get<ApiResponse<ResearcherFacets>>("/researchers/filters", {
    params: buildResearcherFacetParams(query),
    paramsSerializer: { indexes: null },
    signal,
  });
  return {
    topics: Array.isArray(data?.data?.topics) ? data.data.topics : [],
    departments: Array.isArray(data?.data?.departments) ? data.data.departments : [],
    universities: Array.isArray(data?.data?.universities) ? data.data.universities : [],
    ...(Array.isArray(data?.data?.faculties) ? { faculties: data.data.faculties } : {}),
  };
}

export async function fetchResearcher(
  id: number | string,
  signal?: AbortSignal,
): Promise<AcademicResearcher> {
  const encodedId = encodeURIComponent(String(id));
  const { data } = await api.get<ApiResponse<AcademicResearcher>>(
    `/researchers/${encodedId}`,
    { signal },
  );
  return normalizeResearcher(data?.data);
}

/** Creates a researcher record (requires authenticated session cookie). */
export async function createResearcher(
  input: CreateResearcherInput,
  signal?: AbortSignal,
): Promise<AcademicResearcher> {
  const { data } = await api.post<ApiResponse<AcademicResearcher>>("/researchers", input, {
    signal,
  });
  return normalizeResearcher(data?.data);
}

/** Partially updates a researcher record (requires authenticated session cookie). */
export async function updateResearcher(
  id: number | string,
  input: UpdateResearcherInput,
  signal?: AbortSignal,
): Promise<AcademicResearcher> {
  const encodedId = encodeURIComponent(String(id));
  const { data } = await api.patch<ApiResponse<AcademicResearcher>>(
    `/researchers/${encodedId}`,
    input,
    { signal },
  );
  return normalizeResearcher(data?.data);
}

/** Deletes a researcher record (requires authenticated session cookie; body-agnostic). */
export async function deleteResearcher(
  id: number | string,
  signal?: AbortSignal,
): Promise<void> {
  const encodedId = encodeURIComponent(String(id));
  await api.delete(`/researchers/${encodedId}`, { signal });
}

/**
 * Same lookup the legacy researchers service used: a numeric scholarId is already a
 * Semantic Scholar author id; anything else means "search S2 by name, take the top hit".
 */
export async function resolveScholarAuthorId(
  researcher: AcademicResearcher,
  signal?: AbortSignal,
): Promise<string | null> {
  const storedId = researcher.scholarId?.trim() ?? "";
  if (/^\d+$/.test(storedId)) return storedId;

  const query = cleanName(fullName(researcher));
  if (!query) return null;

  const { data } = await api.get<ScholarSearchResponse>("/search", {
    params: { query, limit: 1 },
    signal,
  });
  return data.authors?.[0]?.authorId ?? null;
}

/** Papers, metrics and co-authors from Semantic Scholar, or null when no author matches. */
export async function fetchScholarProfile(
  researcher: AcademicResearcher,
  signal?: AbortSignal,
): Promise<ScholarProfile | null> {
  const authorId = await resolveScholarAuthorId(researcher, signal);
  if (!authorId) return null;

  const { data } = await api.post<ScholarAnalysisResponse>(
    "/analyze",
    { authorId },
    { signal },
  );
  return toScholarProfile(data.author, data.collaborators);
}
