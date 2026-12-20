import type { RequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { catalogFacetValues, readFacetValues } from "../../utils/catalogFacets.js";
import { yearCountsHandler } from "../../utils/yearCounts.js";
import { parseYearBounds } from "../../utils/parseYearBounds.js";
import asyncHandler from "../../lib/async.handler.js";

import { db } from "../../db/db_config.js";


// Decode both legacy text and arrays in the same way as the project cards.
const projectFieldsQuery = Prisma.sql`
    SELECT project.id, btrim(parts.value) AS field
    FROM "graduationProjects" AS project
    CROSS JOIN LATERAL jsonb_array_elements(
        CASE jsonb_typeof(project.domains)
            WHEN 'array' THEN project.domains
            WHEN 'string' THEN jsonb_build_array(project.domains)
            ELSE '[]'::jsonb
        END
    ) AS entry(item)
    CROSS JOIN LATERAL jsonb_array_elements(
        CASE jsonb_typeof(entry.item)
            WHEN 'array' THEN entry.item
            WHEN 'string' THEN jsonb_build_array(entry.item)
            ELSE '[]'::jsonb
        END
    ) AS token(item)
    CROSS JOIN LATERAL regexp_split_to_table(token.item #>> '{}', '[,;|]') AS parts(value)
    WHERE jsonb_typeof(token.item) = 'string'
`;

type ProjectFacetKey = "universities" | "projectFields";

interface ProjectFilterState {
    search?: string;
    university?: string;
    projectField?: string;
    universities: string[];
    projectFields: string[];
    fromYear?: string;
    toYear?: string;
    year?: string;
    sponsorship?: string;
}

function readQueryString(value: unknown): string | undefined {
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function parseProjectFilters(query: Record<string, unknown>): ProjectFilterState {
    return {
        search: readQueryString(query.search),
        university: typeof query.university === "string" ? query.university : undefined,
        projectField: typeof query.projectField === "string" ? query.projectField : undefined,
        universities: readFacetValues(query.universities),
        projectFields: readFacetValues(query.projectFields),
        fromYear: typeof query.fromYear === "string" ? query.fromYear : undefined,
        toYear: typeof query.toYear === "string" ? query.toYear : undefined,
        year: typeof query.year === "string" ? query.year : undefined,
        sponsorship: typeof query.sponsorship === "string" ? query.sponsorship : undefined,
    };
}

function decodeProjectDomains(domains: unknown): string[] {
    const fields: string[] = [];
    const visit = (value: unknown) => {
        if (typeof value === "string") {
            for (const part of value.split(/[,;|]/)) {
                const trimmed = part.trim();
                if (trimmed) fields.push(trimmed);
            }
            return;
        }
        if (Array.isArray(value)) {
            for (const item of value) visit(item);
        }
    };
    visit(domains);
    return fields;
}

async function buildProjectWhere(
    filters: ProjectFilterState,
    options: { omit?: ProjectFacetKey } = {},
): Promise<{ where: Record<string, unknown> } | { error: "Invalid year range" }> {
    const { omit } = options;
    const yearBounds = parseYearBounds(filters.fromYear, filters.toYear);
    if (yearBounds === null || (yearBounds && filters.year)) {
        return { error: "Invalid year range" };
    }

    const postedAt = yearBounds
        ? {
              gte: yearBounds.gte === undefined ? undefined : startOfYear(yearBounds.gte),
              lt: yearBounds.lte === undefined ? undefined : startOfYear(yearBounds.lte + 1),
          }
        : undefined;

    let matchingProjects: { id: number }[] | undefined;
    if (omit !== "projectFields" && filters.projectFields.length) {
        matchingProjects = await db.$queryRaw<{ id: number }[]>`
            SELECT DISTINCT id FROM (${projectFieldsQuery}) AS fields
            WHERE lower(field) IN (${Prisma.join(filters.projectFields.map(field => field.toLowerCase()))})
        `;
    }

    const where: Record<string, unknown> = {
        ...(filters.search && {
            OR: [
                {
                    projectTitle: {
                        contains: filters.search,
                        mode: "insensitive" as const,
                    },
                },
                {
                    supervisor: {
                        contains: filters.search,
                        mode: "insensitive" as const,
                    },
                },
                {
                    coSupervisor: {
                        contains: filters.search,
                        mode: "insensitive" as const,
                    },
                },
            ],
        }),

        ...(omit !== "universities" &&
            (filters.universities.length
                ? { university: { in: filters.universities, mode: "insensitive" as const } }
                : filters.university && {
                      university: {
                          contains: filters.university,
                          mode: "insensitive" as const,
                      },
                  })),

        ...(omit !== "projectFields" &&
            (matchingProjects
                ? { id: { in: matchingProjects.map(project => project.id) } }
                : filters.projectField && {
                      domains: {
                          array_contains: [filters.projectField],
                      },
                  })),

        ...(postedAt && { postedAt }),
        ...(filters.year && {
            postedAt: {
                gte: new Date(`${filters.year}-01-01T00:00:00.000Z`),
                lt: new Date(`${parseInt(filters.year, 10) + 1}-01-01T00:00:00.000Z`),
            },
        }),

        ...(filters.sponsorship === "sponsored" && {
            isSponsored: true,
        }),

        ...(filters.sponsorship === "unsponsored" && {
            isSponsored: false,
        }),
    };

    return { where };
}

export const getProjectFacets: RequestHandler = asyncHandler(async (req, res) => {
    const filters = parseProjectFilters((req.query ?? {}) as Record<string, unknown>);
    const [universitiesResult, fieldsResult] = await Promise.all([
        buildProjectWhere(filters, { omit: "universities" }),
        buildProjectWhere(filters, { omit: "projectFields" }),
    ]);

    if ("error" in universitiesResult || "error" in fieldsResult) {
        res.status(400).json({ success: false, message: "Invalid year range" });
        return;
    }

    const [universityRows, fieldRows] = await Promise.all([
        db.graduationProject.findMany({
            where: universitiesResult.where,
            select: { university: true },
        }),
        db.graduationProject.findMany({
            where: fieldsResult.where,
            select: { domains: true },
        }),
    ]);

    res.json({
        success: true,
        data: {
            universities: catalogFacetValues(universityRows.map(row => row.university)),
            fields: catalogFacetValues(fieldRows.flatMap(row => decodeProjectDomains(row.domains))),
        },
    });
});

export const getProjectYears = yearCountsHandler(async () => {
    const rows = await db.$queryRaw<{ year: number; count: bigint }[]>`
        SELECT EXTRACT(YEAR FROM "postedAt")::int AS year, count(*) AS count
        FROM "graduationProjects"
        WHERE "postedAt" >= TIMESTAMP '0001-01-01' AND "postedAt" < TIMESTAMP '10000-01-01'
        GROUP BY year
        ORDER BY year
    `;
    return rows.map(({ year, count }) => ({ year, count: Number(count) }));
});

function startOfYear(year: number) {
    const start = new Date(0);
    start.setUTCFullYear(year, 0, 1);
    return start;
}

export const getProjectsController = async (req, res) => {
    try {
        const {
            page = "1",
            limit = "10",
            sortBy = "postedAt",
            sortOrder = "desc",
        } = req.query;

        const pageNumber = Math.max(1, parseInt(page, 10) || 1);
        const limitNumber = Math.min(
            100,
            Math.max(1, parseInt(limit, 10) || 10)
        );

        const allowedSortFields = [
            "id",
            "projectTitle",
            "university",
            "postedAt",
            "isSponsored",
            "noOfStudents",
        ];

        const sortField = allowedSortFields.includes(sortBy)
            ? sortBy
            : "postedAt";

        const sortDirection = sortOrder === "asc" ? "asc" : "desc";

        const filters = parseProjectFilters((req.query ?? {}) as Record<string, unknown>);
        const filterResult = await buildProjectWhere(filters);
        if ("error" in filterResult) {
            return res.status(400).json({ success: false, message: filterResult.error });
        }
        const where = filterResult.where;

        const [projects, total] = await Promise.all([
            db.graduationProject.findMany({
                where,
                take: limitNumber,
                skip: (pageNumber - 1) * limitNumber,
                orderBy: {
                    [sortField]: sortDirection,
                },
                include: {
                    sponsorCompany: true,
                },
            }),

            db.graduationProject.count({ where }),
        ]);

        res.status(200).json({
            success: true,
            data: projects,
            pagination: {
                total,
                page: pageNumber,
                limit: limitNumber,
                totalPages: Math.ceil(total / limitNumber),
            },
        });
    } catch (error) {
        console.error("Error fetching projects:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch projects",
        });
    }
};




const getProjectById = (includeApplications: boolean) => async (req, res) => {
    try {
        const id = parseInt(req.params.id, 10);

        if (isNaN(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project ID",
            });
        }

        const project = await db.graduationProject.findUnique({
            where: {
                id,
            },
            include: {
                sponsorCompany: true,
                applications: includeApplications,
            },
        });

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found",
            });
        }

        res.status(200).json({
            success: true,
            data: project,
        });
    } catch (error) {
        console.error("Error fetching project:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch project",
        });
    }
};



export const getProjectsByIdController = getProjectById(true);
export const getCatalogProjectController = getProjectById(false);

export const createProjectController = async (req, res) => {
    try {
        const {
            isSponsored,
            sponsorCompanyId,
            university,
            faculty,
            industry,
            domains,
            supervisor,
            coSupervisor,
            projectTitle,
            noOfStudents,
            documentationLink,
        } = req.body;

        if (!projectTitle || typeof projectTitle !== "string") {
            return res.status(400).json({
                success: false,
                message: "projectTitle is required",
            });
        }

        if (sponsorCompanyId !== undefined && sponsorCompanyId !== null) {
            const company = await db.company.findUnique({
                where: {
                    id: Number(sponsorCompanyId),
                },
            });

            if (!company) {
                return res.status(400).json({
                    success: false,
                    message: "Sponsor company not found",
                });
            }
        }

        const project = await db.graduationProject.create({
            data: {
                isSponsored: Boolean(isSponsored),
                sponsorCompanyId:
                    sponsorCompanyId !== undefined &&
                        sponsorCompanyId !== null
                        ? Number(sponsorCompanyId)
                        : null,

                university: university || null,
                faculty: faculty || null,
                industry: industry || null,
                domains: domains || null,
                supervisor: supervisor || null,
                coSupervisor: coSupervisor || null,
                projectTitle: projectTitle.trim(),
                noOfStudents:
                    noOfStudents !== undefined &&
                        noOfStudents !== null
                        ? Number(noOfStudents)
                        : null,
                documentationLink: documentationLink || null,
            },

            include: {
                sponsorCompany: true,
            },
        });

        res.status(201).json({
            success: true,
            message: "Project created successfully",
            data: project,
        });
    } catch (error) {
        console.error("Error creating project:", error);

        res.status(500).json({
            success: false,
            message: "Failed to create project",
        });
    }
};



export const updateProjectController = async (req, res) => {
    try {
        const id = parseInt(req.params.id, 10);

        if (isNaN(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project ID",
            });
        }

        const existingProject = await db.graduationProject.findUnique({
            where: {
                id,
            },
        });

        if (!existingProject) {
            return res.status(404).json({
                success: false,
                message: "Project not found",
            });
        }

        const {
            isSponsored,
            sponsorCompanyId,
            university,
            faculty,
            industry,
            domains,
            supervisor,
            coSupervisor,
            projectTitle,
            noOfStudents,
            documentationLink,
        } = req.body;

        if (sponsorCompanyId !== undefined && sponsorCompanyId !== null) {
            const company = await db.company.findUnique({
                where: {
                    id: Number(sponsorCompanyId),
                },
            });

            if (!company) {
                return res.status(400).json({
                    success: false,
                    message: "Sponsor company not found",
                });
            }
        }

        const project = await db.graduationProject.update({
            where: {
                id,
            },

            data: {
                ...(isSponsored !== undefined && {
                    isSponsored: Boolean(isSponsored),
                }),

                ...(sponsorCompanyId !== undefined && {
                    sponsorCompanyId:
                        sponsorCompanyId === null
                            ? null
                            : Number(sponsorCompanyId),
                }),

                ...(university !== undefined && {
                    university,
                }),

                ...(faculty !== undefined && {
                    faculty,
                }),

                ...(industry !== undefined && {
                    industry,
                }),

                ...(domains !== undefined && {
                    domains,
                }),

                ...(supervisor !== undefined && {
                    supervisor,
                }),

                ...(coSupervisor !== undefined && {
                    coSupervisor,
                }),

                ...(projectTitle !== undefined && {
                    projectTitle: projectTitle.trim(),
                }),

                ...(noOfStudents !== undefined && {
                    noOfStudents:
                        noOfStudents === null
                            ? null
                            : Number(noOfStudents),
                }),

                ...(documentationLink !== undefined && {
                    documentationLink,
                }),
            },

            include: {
                sponsorCompany: true,
            },
        });

        res.status(200).json({
            success: true,
            message: "Project updated successfully",
            data: project,
        });
    } catch (error) {
        console.error("Error updating project:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update project",
        });
    }
};



export const deleteProjectController = async (req, res) => {
    try {
        const id = parseInt(req.params.id, 10);

        if (isNaN(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project ID",
            });
        }

        // Check project exists
        const existingProject = await db.graduationProject.findUnique({
            where: {
                id,
            },
        });

        if (!existingProject) {
            return res.status(404).json({
                success: false,
                message: "Project not found",
            });
        }

        await db.graduationProject.delete({
            where: {
                id,
            },
        });

        res.status(200).json({
            success: true,
            message: "Project deleted successfully",
        });
    } catch (error) {
        console.error("Error deleting project:", error);

        res.status(500).json({
            success: false,
            message: "Failed to delete project",
        });
    }
};