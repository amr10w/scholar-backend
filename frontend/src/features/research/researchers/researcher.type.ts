/** Local DB research paper attached to a UniversityStaff member on GET /api/researchers/:id */
export interface StaffResearchPaper {
  id: number;
  title: string;
  subtitle?: string | null;
  type?: string | null;
  journalTitle?: string | null;
  doi?: string | null;
  url?: string | null;
  publicationYear?: number | null;
  publicationMonth?: number | null;
  publicationDay?: number | null;
  sourceName?: string | null;
  putCode?: string | null;
}

/** Row returned by GET /api/researchers and GET /api/researchers/:id (backed by universityStaff) */
export interface AcademicResearcher {
  id: number;
  /** Full name from universityStaff.name */
  name?: string;
  firstName: string;
  lastName: string;
  institutionName: string | null;
  department: string | null;
  affiliation: string | null;
  mainTopic: string | null;
  // Json/array column: universityStaff exposes researchInterests as string[], legacy rows may be "A / B"
  subtopics: unknown;
  // Numeric → Semantic Scholar author id, otherwise a Google Scholar user id extracted from googleScholarLink
  scholarId: string | null;
  linkedinUrl: string | null;
  createdAt: string;
  updatedAt: string;

  /* ---- Extended UniversityStaff fields ---- */
  email?: string | null;
  alternativeEmail?: string | null;
  title?: string | null;
  degree?: string | null;
  universityId?: number;
  facultyId?: number | null;
  faculty?: string | null;
  departmentId?: number | null;
  researchInterests?: string[];
  citations?: number | null;
  hIndex?: number | null;
  bio?: string | null;
  papersCount?: number;
  googleScholarLink?: string | null;
  linkedInLink?: string | null;
  orcidLink?: string | null;
  scopusLink?: string | null;
  researchGateLink?: string | null;
  academiaLink?: string | null;
  universityProfileLink?: string | null;
  cvLink?: string | null;
  otherUrl?: string | null;
  researchPapers?: StaffResearchPaper[];
}

/** Sortable fields supported by GET /api/researchers */
export type ResearcherSortField =
  | "id"
  | "name"
  | "citations"
  | "firstName"
  | "lastName"
  | "mainTopic"
  | "institutionName"
  | "university"
  | "faculty"
  | "department"
  | "createdAt";

export type SortOrder = "asc" | "desc";

/** Values available in the full researcher catalog. */
export interface ResearcherFacets {
  topics: string[];
  departments: string[];
  universities: string[];
  faculties?: string[];
}

/** Query params supported by GET /api/researchers. */
export interface ResearcherQuery extends Partial<ResearcherFacets> {
  page?: number;
  limit?: number;
  sortBy?: ResearcherSortField;
  sortOrder?: SortOrder;
  researcher?: string;
  paperTitle?: string;
  firstName?: string;
  lastName?: string;
  mainTopic?: string;
  institutionName?: string;
  faculty?: string;
  department?: string;
}

export interface ResearcherFilters {
  search: string;
  paperTitle: string;
  topics: string[];
  departments: string[];
  faculties: string[];
  universities: string[];
}

/** Payload for POST /api/researchers (auth required) */
export interface CreateResearcherInput {
  name?: string;
  firstName?: string;
  lastName?: string;
  email?: string | null;
  title?: string | null;
  degree?: string | null;
  institutionName?: string | null;
  faculty?: string | null;
  mainTopic?: string | null;
  researchInterests?: string[];
  department?: string | null;
  citations?: number | null;
  bio?: string | null;
  scholarId?: string | null;
  googleScholarLink?: string | null;
  linkedInLink?: string | null;
  orcidLink?: string | null;
  scopusLink?: string | null;
  researchGateLink?: string | null;
  universityProfileLink?: string | null;
  cvLink?: string | null;
}

/** Partial payload for PATCH /api/researchers/:id (auth required) */
export type UpdateResearcherInput = Partial<CreateResearcherInput>;

/** Normalized error categories for UI branching */
export type ResearcherErrorKind =
  | "unauthorized"
  | "not_found"
  | "validation"
  | "network"
  | "server"
  | "unknown";

/* ---- Semantic Scholar payloads proxied by GET /api/search and POST /api/analyze ---- */

export interface ScholarPaperAuthor {
  authorId: string | null;
  name: string;
}

export interface ScholarPaper {
  paperId: string;
  title: string;
  year: number | null;
  venue: string | null;
  citationCount: number | null;
  url?: string | null;
  fieldsOfStudy: string[] | null;
  authors?: ScholarPaperAuthor[];
}

export interface ScholarAuthor {
  authorId: string;
  name: string;
  url?: string;
  hIndex: number | null;
  paperCount: number | null;
  citationCount: number | null;
  primaryField?: string | null;
  papers?: ScholarPaper[];
}

export interface ScholarCollaborator {
  id: string | null;
  name: string;
  count: number;
}

export interface ScholarSearchResponse {
  success: boolean;
  total: number;
  authors: ScholarAuthor[];
}

export interface ScholarAnalysisResponse {
  author: ScholarAuthor;
  collaborators: ScholarCollaborator[];
}

/* ---- View models ---- */

export interface ResearcherStats {
  publications: number;
  citations: number;
  hIndex: number;
}

/** Partial metrics shown on catalog cards when only DB citations/papers are available. */
export type ResearcherCardStats = Partial<ResearcherStats>;

/** Everything a researcher card can show; optional rows are omitted when absent. */
export interface ResearcherSummary {
  id: number;
  name: string;
  initials: string;
  position?: string;
  university?: string;
  universityAbbr?: string;
  bio?: string;
  stats?: ResearcherCardStats;
  tags: string[];
  bookmarked?: boolean;
  /** Retained in the view model, not rendered on cards */
  scholarId?: string | null;
  createdAt?: string;
}

export interface ResearchPaper {
  id: string;
  title: string;
  year?: number;
  venue?: string;
  citations: number;
  url?: string;
}

export interface CoAuthor {
  id: string;
  name: string;
  count: number;
  url?: string;
}

export interface FieldShare {
  name: string;
  count: number;
  /** 0..1 */
  share: number;
}

export interface ScholarProfile {
  authorId: string;
  url: string;
  primaryField?: string;
  stats: ResearcherStats;
  papers: ResearchPaper[];
  coAuthors: CoAuthor[];
  fields: FieldShare[];
}

export type PaperSort = "newest" | "oldest" | "cited";
