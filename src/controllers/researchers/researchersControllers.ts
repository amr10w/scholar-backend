import type { RequestHandler } from "express";
import { Prisma } from "@prisma/client";
import asyncHandler from "../../lib/async.handler.js";
import { catalogFacetValues, readFacetValues } from "../../utils/catalogFacets.js";
import { db } from "../../db/db_config.js";

const PLACEHOLDER_NAMES = new Set([
    "",
    "unknown",
    "n/a",
    "na",
    "none",
    "null",
    "-",
    "—",
    "not specified",
    "unspecified",
]);

const GENERIC_FACULTY_NAMES = new Set([
    ...PLACEHOLDER_NAMES,
    "main",
    "all",
]);

const FACETS_TTL_MS = 5 * 60 * 1000;
const MAX_TOPIC_FACETS = 200;
const MAX_DEPARTMENT_FACETS = 250;

interface ResearcherFacetsPayload {
    topics: string[];
    departments: string[];
    faculties: string[];
    universities: string[];
}

type ResearcherFacetKey = "topics" | "departments" | "faculties" | "universities";

interface ResearcherFilterState {
    id?: number;
    search: string;
    firstName?: string;
    lastName?: string;
    paperTitle?: string;
    scholarId?: string;
    topics: string[];
    departments: string[];
    faculties: string[];
    universities: string[];
    mainTopic?: string;
    institutionName?: string;
    university?: string;
    faculty?: string;
    department?: string;
}

let facetsCache: { data: ResearcherFacetsPayload; expiresAt: number } | null = null;

export function invalidateResearcherFacetsCache(): void {
    facetsCache = null;
}

function firstString(value: unknown): string {
    const raw = Array.isArray(value) ? value[0] : value;
    return typeof raw === "string" ? raw.trim() : "";
}

function parseResearcherFilters(query: Record<string, unknown>): ResearcherFilterState {
    const rawId = firstString(query.id);
    const parsedId = rawId ? parseInt(rawId, 10) : NaN;
    const search = firstString(query.researcher) || firstString(query.search);

    return {
        id: Number.isNaN(parsedId) ? undefined : parsedId,
        search,
        firstName: firstString(query.firstName) || undefined,
        lastName: firstString(query.lastName) || undefined,
        paperTitle: firstString(query.paperTitle) || undefined,
        scholarId: firstString(query.scholarId) || undefined,
        topics: readFacetValues(query.topics),
        departments: readFacetValues(query.departments),
        faculties: readFacetValues(query.faculties),
        universities: readFacetValues(query.universities),
        mainTopic: firstString(query.mainTopic) || undefined,
        institutionName: firstString(query.institutionName) || undefined,
        university: firstString(query.university) || undefined,
        faculty: firstString(query.faculty) || undefined,
        department: firstString(query.department) || undefined,
    };
}

function hasResearcherFacetFilters(filters: ResearcherFilterState): boolean {
    return Boolean(
        filters.id !== undefined ||
        filters.search ||
        filters.firstName ||
        filters.lastName ||
        filters.paperTitle ||
        filters.scholarId ||
        filters.mainTopic ||
        filters.institutionName ||
        filters.university ||
        filters.faculty ||
        filters.department ||
        filters.topics.length ||
        filters.departments.length ||
        filters.faculties.length ||
        filters.universities.length,
    );
}

function buildResearcherWhere(
    filters: ResearcherFilterState,
    options: { omit?: ResearcherFacetKey; topicStaffIds?: number[] | null } = {},
): Prisma.UniversityStaffWhereInput | null {
    const { omit, topicStaffIds = null } = options;
    const mode = "insensitive" as const;
    const andConditions: Prisma.UniversityStaffWhereInput[] = [];

    if (filters.id !== undefined) {
        andConditions.push({ id: filters.id });
    }

    if (filters.search) {
        const tokens = filters.search.split(/\s+/).filter(Boolean);
        for (const token of tokens) {
            andConditions.push({ name: { contains: token, mode } });
        }
    }

    if (filters.firstName) {
        andConditions.push({ name: { contains: filters.firstName, mode } });
    }
    if (filters.lastName) {
        andConditions.push({ name: { contains: filters.lastName, mode } });
    }
    if (filters.paperTitle) {
        andConditions.push({
            researchPapers: {
                some: {
                    title: { contains: filters.paperTitle, mode },
                },
            },
        });
    }
    if (filters.scholarId) {
        andConditions.push({
            googleScholarLink: { contains: filters.scholarId, mode },
        });
    }

    if (omit !== "universities") {
        if (filters.universities.length > 0) {
            andConditions.push({ university: { name: { in: filters.universities, mode } } });
        } else {
            const uniSingle = filters.institutionName || filters.university || "";
            if (uniSingle) {
                andConditions.push({ university: { name: { contains: uniSingle, mode } } });
            }
        }
    }

    if (omit !== "faculties") {
        if (filters.faculties.length > 0) {
            andConditions.push({ faculty: { name: { in: filters.faculties, mode } } });
        } else if (filters.faculty) {
            andConditions.push({ faculty: { name: { contains: filters.faculty, mode } } });
        }
    }

    if (omit !== "departments") {
        if (filters.departments.length > 0) {
            andConditions.push({ department: { name: { in: filters.departments, mode } } });
        } else if (filters.department) {
            andConditions.push({ department: { name: { contains: filters.department, mode } } });
        }
    }

    if (omit !== "topics" && topicStaffIds !== null) {
        if (topicStaffIds.length === 0) {
            return null;
        }
        andConditions.push({ id: { in: topicStaffIds } });
    }

    return andConditions.length > 0 ? { AND: andConditions } : {};
}

function cleanedFacetValue(
    value: string | null | undefined,
    placeholders: Set<string>,
): string | null {
    return cleanLabel(value, placeholders);
}

function limitedCatalogFacetValues(
    values: (string | null)[],
    limit: number,
): string[] {
    const counts = new Map<string, { value: string; count: number }>();
    for (const value of values) {
        if (value === null) continue;
        const key = value.toLowerCase();
        const existing = counts.get(key);
        if (existing) {
            existing.count++;
        } else {
            counts.set(key, { value, count: 1 });
        }
    }
    const topValues = [...counts.values()]
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
        .slice(0, limit)
        .map(entry => entry.value);
    return catalogFacetValues(topValues);
}

async function queryResearcherFacets(filters: ResearcherFilterState): Promise<ResearcherFacetsPayload> {
    const needsTopicLookup = filters.topics.length > 0 || Boolean(filters.mainTopic?.trim());
    const topicStaffIds = needsTopicLookup
        ? await findStaffIdsMatchingTopics(filters.topics, filters.mainTopic)
        : null;

    const whereFor = (omit: ResearcherFacetKey) =>
        buildResearcherWhere(filters, { omit, topicStaffIds });

    const universitiesWhere = whereFor("universities");
    const facultiesWhere = whereFor("faculties");
    const departmentsWhere = whereFor("departments");
    const topicsWhere = whereFor("topics");

    const [universityRows, facultyRows, departmentRows, topicRows] = await Promise.all([
        universitiesWhere === null
            ? Promise.resolve([])
            : db.universityStaff.findMany({
                  where: universitiesWhere,
                  select: { university: { select: { name: true } } },
              }),
        facultiesWhere === null
            ? Promise.resolve([])
            : db.universityStaff.findMany({
                  where: facultiesWhere,
                  select: { faculty: { select: { name: true } } },
              }),
        departmentsWhere === null
            ? Promise.resolve([])
            : db.universityStaff.findMany({
                  where: departmentsWhere,
                  select: { department: { select: { name: true } } },
              }),
        topicsWhere === null
            ? Promise.resolve([])
            : db.universityStaff.findMany({
                  where: topicsWhere,
                  select: { researchInterests: true },
              }),
    ]);

    const universities = catalogFacetValues(
        universityRows.map((row) => {
            const name = cleanedFacetValue(row.university?.name, PLACEHOLDER_NAMES);
            return name && name.toLowerCase() !== "sample university" ? name : null;
        }),
    );

    const faculties = catalogFacetValues(
        facultyRows.map((row) => cleanedFacetValue(row.faculty?.name, GENERIC_FACULTY_NAMES)),
    );

    const departments = limitedCatalogFacetValues(
        departmentRows.map((row) => cleanedFacetValue(row.department?.name, PLACEHOLDER_NAMES)),
        MAX_DEPARTMENT_FACETS,
    );

    const topics = limitedCatalogFacetValues(
        topicRows.flatMap((row) =>
            Array.isArray(row.researchInterests) ? row.researchInterests : [],
        ).map((topic) => cleanedFacetValue(topic, PLACEHOLDER_NAMES)),
        MAX_TOPIC_FACETS,
    );

    return { topics, departments, faculties, universities };
}

export function extractScholarId(googleScholarLink: string | null | undefined): string | null {
    if (!googleScholarLink || typeof googleScholarLink !== "string") return null;
    const trimmed = googleScholarLink.trim();
    if (!trimmed) return null;
    try {
        const parsed = new URL(trimmed);
        const userId = parsed.searchParams.get("user")?.trim();
        return userId || null;
    } catch {
        return null;
    }
}

export function splitFullName(name: string): { firstName: string; lastName: string } {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return { firstName: "", lastName: "" };
    if (parts.length === 1) return { firstName: parts[0], lastName: "" };
    return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

function cleanLabel(value: string | null | undefined, placeholders: Set<string>): string | null {
    if (!value || typeof value !== "string") return null;
    const trimmed = value.trim();
    if (!trimmed || placeholders.has(trimmed.toLowerCase())) return null;
    return trimmed;
}

function normalizeInterestsInput(
    researchInterests: unknown,
    mainTopic: unknown,
    subtopics: unknown,
): string[] {
    const raw: unknown[] = [];
    if (Array.isArray(researchInterests)) raw.push(...researchInterests);
    if (typeof mainTopic === "string" && mainTopic.trim()) raw.push(mainTopic.trim());
    if (Array.isArray(subtopics)) raw.push(...subtopics);
    else if (typeof subtopics === "string" && subtopics.trim()) {
        raw.push(...subtopics.split(/[\/,;|]/));
    }

    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of raw) {
        if (typeof item !== "string") continue;
        const trimmed = item.trim();
        const key = trimmed.toLowerCase();
        if (!trimmed || PLACEHOLDER_NAMES.has(key) || seen.has(key)) continue;
        seen.add(key);
        result.push(trimmed);
    }
    return result;
}

function normalizeScholarLinkInput(
    googleScholarLink: unknown,
    scholarId: unknown,
): string | null | undefined {
    if (googleScholarLink !== undefined) {
        return googleScholarLink ? String(googleScholarLink).trim() : null;
    }
    if (scholarId !== undefined) {
        const raw = scholarId ? String(scholarId).trim() : "";
        if (!raw) return null;
        if (/^https?:\/\//i.test(raw)) return raw;
        return `https://scholar.google.com/citations?user=${encodeURIComponent(raw)}`;
    }
    return undefined;
}

const staffListInclude: Prisma.UniversityStaffInclude = {
    university: { select: { id: true, name: true, shortName: true } },
    faculty: { select: { id: true, name: true } },
    department: { select: { id: true, name: true } },
    _count: { select: { researchPapers: true } },
};

const staffDetailInclude: Prisma.UniversityStaffInclude = {
    ...staffListInclude,
    researchPapers: {
        orderBy: [{ publicationYear: "desc" }, { id: "desc" }],
        take: 50,
    },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeUniversityStaff(staff: any) {
    const fullName = typeof staff.name === "string" ? staff.name.trim() : "";
    const { firstName, lastName } = splitFullName(fullName);
    const universityName = staff.university?.name ?? null;
    const facultyName = cleanLabel(staff.faculty?.name, GENERIC_FACULTY_NAMES);
    const departmentName = cleanLabel(staff.department?.name, PLACEHOLDER_NAMES);
    const interests = Array.isArray(staff.researchInterests)
        ? staff.researchInterests
              .map((tag: unknown) => (typeof tag === "string" ? tag.trim() : ""))
              .filter((tag: string) => tag.length > 0 && !PLACEHOLDER_NAMES.has(tag.toLowerCase()))
        : [];
    const scholarId = extractScholarId(staff.googleScholarLink);
    const papersCount =
        typeof staff._count?.researchPapers === "number"
            ? staff._count.researchPapers
            : Array.isArray(staff.researchPapers)
              ? staff.researchPapers.length
              : 0;

    return {
        id: staff.id,
        name: fullName,
        firstName,
        lastName,
        email: staff.email ?? null,
        alternativeEmail: staff.alternativeEmail ?? null,
        title: cleanLabel(staff.title, PLACEHOLDER_NAMES),
        degree: cleanLabel(staff.degree, PLACEHOLDER_NAMES),
        universityId: staff.universityId,
        university: staff.university
            ? {
                  id: staff.university.id,
                  name: staff.university.name,
                  shortName: staff.university.shortName ?? null,
              }
            : null,
        institutionName: universityName,
        facultyId: staff.facultyId ?? null,
        faculty: facultyName,
        affiliation: facultyName,
        departmentId: staff.departmentId ?? null,
        department: departmentName,
        researchInterests: interests,
        mainTopic: interests[0] ?? null,
        subtopics: interests.length ? interests : null,
        citations: typeof staff.citations === "number" ? staff.citations : null,
        bio: cleanLabel(staff.bio, PLACEHOLDER_NAMES),
        papersCount,
        googleScholarLink: staff.googleScholarLink ?? null,
        scholarId,
        linkedInLink: staff.linkedInLink ?? null,
        linkedinUrl: staff.linkedInLink ?? null,
        orcidLink: staff.orcidLink ?? null,
        scopusLink: staff.scopusLink ?? null,
        researchGateLink: staff.researchGateLink ?? null,
        academiaLink: staff.academiaLink ?? null,
        universityProfileLink: staff.universityProfileLink ?? null,
        cvLink: staff.cvLink ?? null,
        otherUrl: staff.otherUrl ?? null,
        ...(Array.isArray(staff.researchPapers) && {
            researchPapers: staff.researchPapers.map((paper: Record<string, unknown>) => ({
                ...paper,
                putCode:
                    paper.putCode !== null && paper.putCode !== undefined
                        ? String(paper.putCode)
                        : null,
            })),
        }),
        createdAt: staff.createdAt,
        updatedAt: staff.updatedAt,
    };
}

async function resolveTaxonomyIds(input: {
    universityId?: unknown;
    institutionName?: unknown;
    university?: unknown;
    facultyId?: unknown;
    faculty?: unknown;
    departmentId?: unknown;
    department?: unknown;
    fallbackUniversityId?: number;
}) {
    let universityId =
        input.universityId !== undefined && input.universityId !== null
            ? Number(input.universityId)
            : undefined;

    const uniNameRaw =
        typeof input.institutionName === "string"
            ? input.institutionName.trim()
            : typeof input.university === "string"
              ? input.university.trim()
              : "";

    if (!universityId && uniNameRaw) {
        const uni = await db.university.upsert({
            where: { name: uniNameRaw },
            update: {},
            create: { name: uniNameRaw },
        });
        universityId = uni.id;
    }

    if (!universityId) {
        if (input.fallbackUniversityId) {
            universityId = input.fallbackUniversityId;
        } else {
            const defaultUni = await db.university.upsert({
                where: { name: "Independent" },
                update: {},
                create: { name: "Independent" },
            });
            universityId = defaultUni.id;
        }
    }

    let facultyId: number | null | undefined =
        input.facultyId !== undefined
            ? input.facultyId === null
                ? null
                : Number(input.facultyId)
            : undefined;

    if (facultyId === undefined && typeof input.faculty === "string") {
        const facName = input.faculty.trim();
        if (!facName) {
            facultyId = null;
        } else {
            const fac = await db.faculty.upsert({
                where: { name_universityId: { name: facName, universityId } },
                update: {},
                create: { name: facName, universityId },
            });
            facultyId = fac.id;
        }
    }

    let departmentId: number | null | undefined =
        input.departmentId !== undefined
            ? input.departmentId === null
                ? null
                : Number(input.departmentId)
            : undefined;

    if (departmentId === undefined && typeof input.department === "string") {
        const depName = input.department.trim();
        if (!depName) {
            departmentId = null;
        } else {
            let targetFacultyId = facultyId;
            if (!targetFacultyId) {
                const mainFaculty = await db.faculty.upsert({
                    where: { name_universityId: { name: "Main", universityId } },
                    update: {},
                    create: { name: "Main", universityId },
                });
                targetFacultyId = mainFaculty.id;
                facultyId = targetFacultyId;
            }
            const dep = await db.department.upsert({
                where: { name_facultyId: { name: depName, facultyId: targetFacultyId } },
                update: {},
                create: { name: depName, facultyId: targetFacultyId },
            });
            departmentId = dep.id;
        }
    }

    return { universityId, facultyId, departmentId };
}

export const getResearcherFacets: RequestHandler = asyncHandler(async (req, res) => {
    const filters = parseResearcherFilters((req.query ?? {}) as Record<string, unknown>);
    const now = Date.now();

    if (!hasResearcherFacetFilters(filters) && facetsCache && facetsCache.expiresAt > now) {
        res.json({ success: true, data: facetsCache.data });
        return;
    }

    const data = await queryResearcherFacets(filters);

    if (!hasResearcherFacetFilters(filters)) {
        facetsCache = { data, expiresAt: now + FACETS_TTL_MS };
    }

    res.json({ success: true, data });
});

async function findStaffIdsMatchingTopics(
    topics: string[],
    mainTopic: string | undefined,
): Promise<number[] | null> {
    if (topics.length > 0) {
        const lowerTopics = topics.map((t) => t.trim().toLowerCase()).filter(Boolean);
        if (lowerTopics.length === 0) return null;
        const rows = await db.$queryRaw<{ id: number }[]>`
            SELECT "id"
            FROM "universityStaff"
            WHERE EXISTS (
                SELECT 1
                FROM unnest("researchInterests") AS ri
                WHERE LOWER(TRIM(ri)) = ANY(${lowerTopics}::text[])
            )
        `;
        return rows.map((row) => row.id);
    }

    const trimmedMain = mainTopic?.trim();
    if (trimmedMain) {
        const pattern = `%${trimmedMain}%`;
        const rows = await db.$queryRaw<{ id: number }[]>`
            SELECT "id"
            FROM "universityStaff"
            WHERE EXISTS (
                SELECT 1
                FROM unnest("researchInterests") AS ri
                WHERE ri ILIKE ${pattern}
            )
        `;
        return rows.map((row) => row.id);
    }

    return null;
}

function buildOrderBy(
    sortBy: string | undefined,
    sortOrder: string | undefined,
): Prisma.UniversityStaffOrderByWithRelationInput[] {
    const hasExplicitSort = typeof sortBy === "string" && sortBy.trim().length > 0;
    const direction: Prisma.SortOrder = sortOrder === "desc" ? "desc" : "asc";

    if (!hasExplicitSort) {
        return [{ citations: { sort: "desc", nulls: "last" } }, { id: "asc" }];
    }

    switch (sortBy) {
        case "citations":
            return [
                { citations: { sort: sortOrder === "asc" ? "asc" : "desc", nulls: "last" } },
                { id: "asc" },
            ];
        case "name":
        case "firstName":
        case "lastName":
            return [{ name: direction }, { id: "asc" }];
        case "institutionName":
        case "university":
            return [{ university: { name: direction } }, { id: "asc" }];
        case "faculty":
            return [{ faculty: { name: direction } }, { id: "asc" }];
        case "department":
            return [{ department: { name: direction } }, { id: "asc" }];
        case "createdAt":
            return [{ createdAt: direction }, { id: "asc" }];
        case "id":
        default:
            return [{ id: direction }];
    }
}

export const getResearchersController = async (req, res) => {
    try {
        const { page = "1", limit = "10", sortBy, sortOrder } = req.query;
        const pageNumber = Math.max(1, parseInt(page as string, 10) || 1);
        const limitNumber = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 10));

        const filters = parseResearcherFilters((req.query ?? {}) as Record<string, unknown>);
        const needsTopicLookup = filters.topics.length > 0 || Boolean(filters.mainTopic?.trim());
        const topicStaffIds = needsTopicLookup
            ? await findStaffIdsMatchingTopics(filters.topics, filters.mainTopic)
            : null;
        const whereOrNull = buildResearcherWhere(filters, { topicStaffIds });

        if (whereOrNull === null) {
            return res.json({
                success: true,
                data: [],
                pagination: {
                    total: 0,
                    page: pageNumber,
                    limit: limitNumber,
                    totalPages: 0,
                },
            });
        }

        const where: Prisma.UniversityStaffWhereInput = whereOrNull;

        const orderBy = buildOrderBy(
            typeof sortBy === "string" ? sortBy : undefined,
            typeof sortOrder === "string" ? sortOrder : undefined,
        );

        const [staffRows, total] = await Promise.all([
            db.universityStaff.findMany({
                where,
                include: staffListInclude,
                take: limitNumber,
                skip: (pageNumber - 1) * limitNumber,
                orderBy,
            }),
            db.universityStaff.count({ where }),
        ]);

        res.json({
            success: true,
            data: staffRows.map(serializeUniversityStaff),
            pagination: {
                total,
                page: pageNumber,
                limit: limitNumber,
                totalPages: Math.ceil(total / limitNumber),
            },
        });
    } catch (error) {
        console.error("Error fetching researchers:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch researchers",
        });
    }
};

export const getResearcherByIdController = async (req, res) => {
    try {
        const { id } = req.params;
        const researcherId = parseInt(id as string, 10);

        if (isNaN(researcherId) || researcherId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid researcher ID provided",
            });
        }

        const staff = await db.universityStaff.findUnique({
            where: { id: researcherId },
            include: staffDetailInclude,
        });

        if (!staff) {
            return res.status(404).json({
                success: false,
                message: "Researcher not found",
            });
        }

        return res.status(200).json({
            success: true,
            data: serializeUniversityStaff(staff),
            message: "Researcher retrieved successfully",
        });
    } catch (error) {
        console.error("Error fetching researcher by ID:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

export const createResearcherController = async (req, res) => {
    try {
        const {
            name,
            firstName,
            lastName,
            email,
            alternativeEmail,
            title,
            degree,
            universityId,
            institutionName,
            university,
            facultyId,
            faculty,
            departmentId,
            department,
            researchInterests,
            mainTopic,
            subtopics,
            citations,
            bio,
            googleScholarLink,
            scholarId,
            linkedInLink,
            linkedinUrl,
            orcidLink,
            scopusLink,
            researchGateLink,
            academiaLink,
            universityProfileLink,
            cvLink,
            otherUrl,
        } = req.body;

        const resolvedName =
            typeof name === "string" && name.trim()
                ? name.trim()
                : [firstName, lastName]
                      .filter((part): part is string => typeof part === "string" && part.trim() !== "")
                      .map((part) => part.trim())
                      .join(" ");

        if (!resolvedName) {
            return res.status(400).json({
                success: false,
                message: "Name (or firstName and lastName) is required",
            });
        }

        const taxonomy = await resolveTaxonomyIds({
            universityId,
            institutionName,
            university,
            facultyId,
            faculty,
            departmentId,
            department,
        });

        const interests = normalizeInterestsInput(researchInterests, mainTopic, subtopics);
        const resolvedScholarLink = normalizeScholarLinkInput(googleScholarLink, scholarId);
        const resolvedLinkedIn =
            linkedInLink !== undefined
                ? linkedInLink
                    ? String(linkedInLink).trim()
                    : null
                : linkedinUrl !== undefined
                  ? linkedinUrl
                      ? String(linkedinUrl).trim()
                      : null
                  : null;

        const created = await db.universityStaff.create({
            data: {
                name: resolvedName,
                email: email ? String(email).trim() : null,
                alternativeEmail: alternativeEmail ? String(alternativeEmail).trim() : null,
                title: title ? String(title).trim() : null,
                degree: degree ? String(degree).trim() : null,
                universityId: taxonomy.universityId,
                facultyId: taxonomy.facultyId ?? null,
                departmentId: taxonomy.departmentId ?? null,
                researchInterests: interests,
                citations:
                    citations !== undefined && citations !== null && citations !== ""
                        ? Number(citations)
                        : null,
                bio: bio ? String(bio).trim() : null,
                googleScholarLink: resolvedScholarLink ?? null,
                linkedInLink: resolvedLinkedIn,
                orcidLink: orcidLink ? String(orcidLink).trim() : null,
                scopusLink: scopusLink ? String(scopusLink).trim() : null,
                researchGateLink: researchGateLink ? String(researchGateLink).trim() : null,
                academiaLink: academiaLink ? String(academiaLink).trim() : null,
                universityProfileLink: universityProfileLink
                    ? String(universityProfileLink).trim()
                    : null,
                cvLink: cvLink ? String(cvLink).trim() : null,
                otherUrl: otherUrl ? String(otherUrl).trim() : null,
            },
            include: staffListInclude,
        });

        invalidateResearcherFacetsCache();

        return res.status(201).json({
            success: true,
            data: serializeUniversityStaff(created),
            message: "Researcher created successfully",
        });
    } catch (error) {
        console.error("Error creating researcher:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

export const updateResearcherController = async (req, res) => {
    try {
        const { id } = req.params;
        const researcherId = parseInt(id as string, 10);

        if (isNaN(researcherId) || researcherId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid researcher ID provided",
            });
        }

        const existing = await db.universityStaff.findUnique({
            where: { id: researcherId },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Researcher not found",
            });
        }

        const {
            name,
            firstName,
            lastName,
            email,
            alternativeEmail,
            title,
            degree,
            universityId,
            institutionName,
            university,
            facultyId,
            faculty,
            departmentId,
            department,
            researchInterests,
            mainTopic,
            subtopics,
            citations,
            bio,
            googleScholarLink,
            scholarId,
            linkedInLink,
            linkedinUrl,
            orcidLink,
            scopusLink,
            researchGateLink,
            academiaLink,
            universityProfileLink,
            cvLink,
            otherUrl,
        } = req.body;

        let nextName: string | undefined;
        if (name !== undefined) {
            const trimmed = String(name ?? "").trim();
            if (!trimmed) {
                return res.status(400).json({
                    success: false,
                    message: "Name cannot be empty",
                });
            }
            nextName = trimmed;
        } else if (firstName !== undefined || lastName !== undefined) {
            const currentParts = splitFullName(existing.name);
            const nextFirst = firstName !== undefined ? String(firstName ?? "").trim() : currentParts.firstName;
            const nextLast = lastName !== undefined ? String(lastName ?? "").trim() : currentParts.lastName;
            const combined = [nextFirst, nextLast].filter(Boolean).join(" ").trim();
            if (!combined) {
                return res.status(400).json({
                    success: false,
                    message: "Name cannot be empty",
                });
            }
            nextName = combined;
        }

        const taxonomyTouched =
            universityId !== undefined ||
            institutionName !== undefined ||
            university !== undefined ||
            facultyId !== undefined ||
            faculty !== undefined ||
            departmentId !== undefined ||
            department !== undefined;

        const taxonomy = taxonomyTouched
            ? await resolveTaxonomyIds({
                  universityId,
                  institutionName,
                  university,
                  facultyId: facultyId !== undefined ? facultyId : existing.facultyId,
                  faculty,
                  departmentId,
                  department,
                  fallbackUniversityId: existing.universityId,
              })
            : null;

        const interestsTouched =
            researchInterests !== undefined || mainTopic !== undefined || subtopics !== undefined;

        const resolvedScholarLink = normalizeScholarLinkInput(googleScholarLink, scholarId);
        const resolvedLinkedIn =
            linkedInLink !== undefined
                ? linkedInLink
                    ? String(linkedInLink).trim()
                    : null
                : linkedinUrl !== undefined
                  ? linkedinUrl
                      ? String(linkedinUrl).trim()
                      : null
                  : undefined;

        const updated = await db.universityStaff.update({
            where: { id: researcherId },
            data: {
                ...(nextName !== undefined && { name: nextName }),
                ...(email !== undefined && { email: email ? String(email).trim() : null }),
                ...(alternativeEmail !== undefined && {
                    alternativeEmail: alternativeEmail ? String(alternativeEmail).trim() : null,
                }),
                ...(title !== undefined && { title: title ? String(title).trim() : null }),
                ...(degree !== undefined && { degree: degree ? String(degree).trim() : null }),
                ...(taxonomy && {
                    universityId: taxonomy.universityId,
                    ...(taxonomy.facultyId !== undefined && { facultyId: taxonomy.facultyId }),
                    ...(taxonomy.departmentId !== undefined && { departmentId: taxonomy.departmentId }),
                }),
                ...(interestsTouched && {
                    researchInterests: normalizeInterestsInput(
                        researchInterests,
                        mainTopic,
                        subtopics,
                    ),
                }),
                ...(citations !== undefined && {
                    citations: citations === null || citations === "" ? null : Number(citations),
                }),
                ...(bio !== undefined && { bio: bio ? String(bio).trim() : null }),
                ...(resolvedScholarLink !== undefined && {
                    googleScholarLink: resolvedScholarLink,
                }),
                ...(resolvedLinkedIn !== undefined && { linkedInLink: resolvedLinkedIn }),
                ...(orcidLink !== undefined && {
                    orcidLink: orcidLink ? String(orcidLink).trim() : null,
                }),
                ...(scopusLink !== undefined && {
                    scopusLink: scopusLink ? String(scopusLink).trim() : null,
                }),
                ...(researchGateLink !== undefined && {
                    researchGateLink: researchGateLink ? String(researchGateLink).trim() : null,
                }),
                ...(academiaLink !== undefined && {
                    academiaLink: academiaLink ? String(academiaLink).trim() : null,
                }),
                ...(universityProfileLink !== undefined && {
                    universityProfileLink: universityProfileLink
                        ? String(universityProfileLink).trim()
                        : null,
                }),
                ...(cvLink !== undefined && { cvLink: cvLink ? String(cvLink).trim() : null }),
                ...(otherUrl !== undefined && {
                    otherUrl: otherUrl ? String(otherUrl).trim() : null,
                }),
            },
            include: staffListInclude,
        });

        invalidateResearcherFacetsCache();

        return res.status(200).json({
            success: true,
            data: serializeUniversityStaff(updated),
            message: "Researcher updated successfully",
        });
    } catch (error) {
        console.error("Error updating researcher:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

export const deleteResearcherController = async (req, res) => {
    try {
        const { id } = req.params;
        const researcherId = parseInt(id as string, 10);

        if (isNaN(researcherId) || researcherId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid researcher ID provided",
            });
        }

        const existing = await db.universityStaff.findUnique({
            where: { id: researcherId },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Researcher not found",
            });
        }

        await db.universityStaff.delete({
            where: { id: researcherId },
        });

        invalidateResearcherFacetsCache();

        return res.status(200).json({
            success: true,
            message: "Researcher deleted successfully",
        });
    } catch (error) {
        console.error("Error deleting researcher:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};
