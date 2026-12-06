import type { Request, RequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { catalogFacetValues, readFacetValues } from "../../utils/catalogFacets.js";
import { yearCountsBody, yearCountsHandler } from "../../utils/yearCounts.js";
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

function startOfYear(year: number) {
    const start = new Date(0);
    start.setUTCFullYear(year, 0, 1);
    return start;
}

async function projectWhere(
    query: Request["query"],
    includeYears = true,
): Promise<Prisma.GraduationProjectWhereInput | null> {
    const { search, university, projectField, year, fromYear, toYear, sponsorship } = query;
    const yearBounds = includeYears ? parseYearBounds(fromYear, toYear) : undefined;
    const exactYear = includeYears ? parseYearBounds(year, year) : undefined;
    if (yearBounds === null || exactYear === null || (yearBounds && exactYear)) return null;

    const bounds = yearBounds ?? exactYear;
    const universities = readFacetValues(query.universities);
    const projectFields = readFacetValues(query.projectFields);
    const matchingProjects = projectFields.length
        ? await db.$queryRaw<{ id: number }[]>`
            SELECT DISTINCT id FROM (${projectFieldsQuery}) AS fields
            WHERE lower(field) IN (${Prisma.join(projectFields.map(field => field.toLowerCase()))})
        `
        : undefined;
    const mode = "insensitive" as const;

    return {
        ...(typeof search === "string" && search && {
            OR: [
                { projectTitle: { contains: search, mode } },
                { supervisor: { contains: search, mode } },
                { coSupervisor: { contains: search, mode } },
            ],
        }),
        ...(universities.length
            ? { university: { in: universities, mode } }
            : typeof university === "string" && university && {
                university: { contains: university, mode },
            }),
        ...(matchingProjects
            ? { id: { in: matchingProjects.map(project => project.id) } }
            : typeof projectField === "string" && projectField && {
                domains: { array_contains: [projectField] },
            }),
        ...(bounds && {
            postedAt: {
                gte: bounds.gte === undefined ? undefined : startOfYear(bounds.gte),
                lt: bounds.lte === undefined ? undefined : startOfYear(bounds.lte + 1),
            },
        }),
        ...(sponsorship === "sponsored" && { isSponsored: true }),
        ...(sponsorship === "unsponsored" && { isSponsored: false }),
    };
}

async function projectFacetValues(where: Prisma.GraduationProjectWhereInput) {
    if (Object.keys(where).length === 0) {
        return Promise.all([
            db.graduationProject.groupBy({ by: ["university", "isSponsored"] }),
            db.$queryRaw<{ field: string }[]>`
                SELECT DISTINCT field FROM (${projectFieldsQuery}) AS fields
            `,
        ]);
    }

    const projects = await db.graduationProject.findMany({
        where,
        select: { id: true, university: true, isSponsored: true },
    });
    const fields = projects.length > 0
        ? await db.$queryRaw<{ field: string }[]>`
            SELECT DISTINCT field FROM (${projectFieldsQuery}) AS fields
            WHERE id = ANY(${projects.map(project => project.id)}::int[])
        `
        : [];
    return [projects, fields] as const;
}

export const getProjectFacets: RequestHandler = asyncHandler(async (req, res) => {
    const where = await projectWhere(req.query);
    if (!where) return res.status(400).json({ success: false, message: "Invalid year range" });

    const [projects, fields] = await projectFacetValues(where);
    const statuses = new Set(projects.map(project => project.isSponsored));
    res.json({ success: true, data: {
        universities: catalogFacetValues(projects.map(project => project.university)),
        fields: catalogFacetValues(fields.map(row => row.field)),
        sponsorships: [true, false]
            .filter(status => statuses.has(status))
            .map(status => status ? "sponsored" : "unsponsored"),
    } });
});

const getUnfilteredProjectYears = yearCountsHandler(async () => {
    const rows = await db.$queryRaw<{ year: number; count: bigint }[]>`
        SELECT EXTRACT(YEAR FROM "postedAt")::int AS year, count(*) AS count
        FROM "graduationProjects"
        WHERE "postedAt" >= TIMESTAMP '0001-01-01' AND "postedAt" < TIMESTAMP '10000-01-01'
        GROUP BY year
        ORDER BY year
    `;
    return rows.map(({ year, count }) => ({ year, count: Number(count) }));
});

export const getProjectYears: RequestHandler = asyncHandler(async (req, res, next) => {
    const where = await projectWhere(req.query, false);
    if (Object.keys(where).length === 0) return getUnfilteredProjectYears(req, res, next);

    const rows = await db.graduationProject.groupBy({
        by: ["postedAt"],
        where: { ...where, postedAt: { gte: startOfYear(1), lt: startOfYear(10_000) } },
        _count: { postedAt: true },
    });
    const totals = new Map<number, number>();
    for (const { postedAt, _count } of rows) {
        const year = postedAt.getUTCFullYear();
        totals.set(year, (totals.get(year) ?? 0) + _count.postedAt);
    }
    const counts = [...totals].sort(([a], [b]) => a - b).map(([year, count]) => ({ year, count }));
    res.json(yearCountsBody(counts));
});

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

        const where = await projectWhere(req.query);
        if (!where) {
            return res.status(400).json({ success: false, message: "Invalid year range" });
        }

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
