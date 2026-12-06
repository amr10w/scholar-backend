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

let facetsCache: { data: ResearcherFacetsPayload; expiresAt: number } | null = null;

export function invalidateResearcherFacetsCache(): void {
    facetsCache = null;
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
    const conditions = await getResearcherFilterConditions(req.query ?? {});
    if (conditions === null || conditions.length > 0) {
        const data = conditions ? await getFilteredResearcherFacets({ AND: conditions }) : {
            topics: [], departments: [], faculties: [], universities: [],
        };
        res.json({ success: true, data });
        return;
    }

    const now = Date.now();
    if (facetsCache && facetsCache.expiresAt > now) {
        res.json({ success: true, data: facetsCache.data });
        return;
    }

    const [universityRows, facultyRows, departmentRows, topicRows] = await Promise.all([
        db.$queryRaw<{ name: string }[]>`
            SELECT DISTINCT u."name"
            FROM "universities" u
            INNER JOIN "universityStaff" s ON s."universityId" = u."id"
            WHERE LOWER(TRIM(u."name")) <> 'sample university'
            ORDER BY u."name" ASC
        `,
        db.$queryRaw<{ name: string }[]>`
            SELECT DISTINCT f."name"
            FROM "faculties" f
            INNER JOIN "universityStaff" s ON s."facultyId" = f."id"
            WHERE LOWER(TRIM(f."name")) NOT IN ('', 'main', 'all', 'not specified', 'unknown', 'n/a', 'na', 'none', 'null', '-', '—')
            ORDER BY f."name" ASC
        `,
        db.$queryRaw<{ name: string }[]>`
            SELECT d."name", COUNT(s."id")::int AS staff_count
            FROM "departments" d
            INNER JOIN "universityStaff" s ON s."departmentId" = d."id"
            WHERE LOWER(TRIM(d."name")) NOT IN ('', 'not specified', 'unknown', 'n/a', 'na', 'none', 'null', '-', '—')
            GROUP BY d."name"
            ORDER BY staff_count DESC, d."name" ASC
            LIMIT ${MAX_DEPARTMENT_FACETS}
        `,
        db.$queryRaw<{ topic: string }[]>`
            SELECT MODE() WITHIN GROUP (ORDER BY TRIM(ri)) AS topic, COUNT(*)::int AS cnt
            FROM "universityStaff", LATERAL unnest("researchInterests") AS ri
            WHERE TRIM(ri) <> ''
              AND LOWER(TRIM(ri)) NOT IN ('unknown', 'n/a', 'na', 'none', 'null', '-', '—', 'not specified')
            GROUP BY LOWER(TRIM(ri))
            ORDER BY cnt DESC, topic ASC
            LIMIT ${MAX_TOPIC_FACETS}
        `,
    ]);

    const data: ResearcherFacetsPayload = {
        topics: catalogFacetValues(topicRows.map((row) => row.topic)),
        departments: catalogFacetValues(departmentRows.map((row) => row.name)),
        faculties: catalogFacetValues(facultyRows.map((row) => row.name)),
        universities: catalogFacetValues(universityRows.map((row) => row.name)),
    };

    facetsCache = { data, expiresAt: now + FACETS_TTL_MS };
    res.json({ success: true, data });
});

function rankedFacetValues(counts: Map<string, number>, limit: number): string[] {
    return catalogFacetValues([...counts]
        .sort(([a, aCount], [b, bCount]) => bCount - aCount || a.localeCompare(b))
        .slice(0, limit)
        .map(([value]) => value));
}

async function getFilteredResearcherFacets(
    where: Prisma.UniversityStaffWhereInput,
): Promise<ResearcherFacetsPayload> {
    const rows = await db.universityStaff.findMany({
        where,
        select: {
            researchInterests: true,
            university: { select: { name: true } },
            faculty: { select: { name: true } },
            department: { select: { name: true } },
        },
    });

    const universities: string[] = [];
    const faculties: string[] = [];
    const departments = new Map<string, number>();
    const topics = new Map<string, { label: string; count: number }>();
    for (const row of rows) {
        const university = row.university?.name;
        if (university && university.trim().toLowerCase() !== "sample university") {
            universities.push(university);
        }
        const faculty = row.faculty?.name;
        if (faculty && cleanLabel(faculty, GENERIC_FACULTY_NAMES)) faculties.push(faculty);

        const department = row.department?.name;
        if (department && cleanLabel(department, PLACEHOLDER_NAMES)) {
            departments.set(department, (departments.get(department) ?? 0) + 1);
        }
        for (const interest of row.researchInterests) {
            const label = cleanLabel(interest, PLACEHOLDER_NAMES);
            if (!label) continue;
            const key = label.toLowerCase();
            const existing = topics.get(key);
            if (existing) {
                existing.count += 1;
                if (label < existing.label) existing.label = label;
            } else {
                topics.set(key, { label, count: 1 });
            }
        }
    }

    return {
        universities: catalogFacetValues(universities),
        faculties: catalogFacetValues(faculties),
        departments: rankedFacetValues(departments, MAX_DEPARTMENT_FACETS),
        topics: rankedFacetValues(
            new Map([...topics.values()].map(({ label, count }) => [label, count])),
            MAX_TOPIC_FACETS,
        ),
    };
}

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

async function getResearcherFilterConditions(
    query: Record<string, unknown>,
): Promise<Prisma.UniversityStaffWhereInput[] | null> {
    const {
        id,
        search,
        firstName,
        lastName,
        mainTopic,
        institutionName,
        university,
        faculty,
        researcher,
        scholarId,
        department,
    } = query;

    const topics = readFacetValues(query.topics);
    const departments = readFacetValues(query.departments);
    const faculties = readFacetValues(query.faculties);
    const universities = readFacetValues(query.universities);
    const mode = "insensitive" as const;

    const andConditions: Prisma.UniversityStaffWhereInput[] = [];

    const parsedId = id ? parseInt(id as string, 10) : NaN;
    if (id && !Number.isNaN(parsedId)) {
        andConditions.push({ id: parsedId });
    }

    // Token-based full-name search (works for multi-word Egyptian names even skipping middle names)
    const nameQuery =
        typeof researcher === "string" && researcher.trim()
            ? researcher.trim()
            : typeof search === "string" && search.trim()
              ? search.trim()
              : "";

    if (nameQuery) {
        const tokens = nameQuery.split(/\s+/).filter(Boolean);
        for (const token of tokens) {
            andConditions.push({ name: { contains: token, mode } });
        }
    }

    if (typeof firstName === "string" && firstName.trim()) {
        andConditions.push({ name: { contains: firstName.trim(), mode } });
    }
    if (typeof lastName === "string" && lastName.trim()) {
        andConditions.push({ name: { contains: lastName.trim(), mode } });
    }

    if (typeof scholarId === "string" && scholarId.trim()) {
        andConditions.push({
            googleScholarLink: { contains: scholarId.trim(), mode },
        });
    }

    if (universities.length > 0) {
        andConditions.push({ university: { name: { in: universities, mode } } });
    } else {
        const uniSingle =
            typeof institutionName === "string" && institutionName.trim()
                ? institutionName.trim()
                : typeof university === "string" && university.trim()
                  ? university.trim()
                  : "";
        if (uniSingle) {
            andConditions.push({ university: { name: { contains: uniSingle, mode } } });
        }
    }

    if (faculties.length > 0) {
        andConditions.push({ faculty: { name: { in: faculties, mode } } });
    } else if (typeof faculty === "string" && faculty.trim()) {
        andConditions.push({ faculty: { name: { contains: faculty.trim(), mode } } });
    }

    if (departments.length > 0) {
        andConditions.push({ department: { name: { in: departments, mode } } });
    } else if (typeof department === "string" && department.trim()) {
        andConditions.push({ department: { name: { contains: department.trim(), mode } } });
    }

    const topicStaffIds = await findStaffIdsMatchingTopics(
        topics,
        typeof mainTopic === "string" ? mainTopic : undefined,
    );
    if (topicStaffIds !== null) {
        if (topicStaffIds.length === 0) return null;
        andConditions.push({ id: { in: topicStaffIds } });
    }
    return andConditions;
}

export const getResearchersController = async (req, res) => {
    try {
        const { page = "1", limit = "10", sortBy, sortOrder } = req.query;
        const pageNumber = Math.max(1, parseInt(page as string, 10) || 1);
        const limitNumber = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 10));

        const conditions = await getResearcherFilterConditions(req.query);
        if (conditions === null) {
            return res.json({
                success: true,
                data: [],
                pagination: { total: 0, page: pageNumber, limit: limitNumber, totalPages: 0 },
            });
        }
        const where = conditions.length > 0 ? { AND: conditions } : {};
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
