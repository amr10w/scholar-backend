import type { RequestHandler } from "express";
import asyncHandler from "../../lib/async.handler.js";
import { catalogFacetValues, readFacetValues } from "../../utils/catalogFacets.js";
import { db } from "../../db/db_config.js";

const COUNTRY_TO_CANONICAL: Record<string, string> = {
    eg: "Egypt",
    egy: "Egypt",
    egypt: "Egypt",
    fr: "France",
    fra: "France",
    france: "France",
    de: "Germany",
    deu: "Germany",
    germany: "Germany",
    us: "United States",
    usa: "United States",
    "united states": "United States",
    "united states of america": "United States",
    uk: "United Kingdom",
    gb: "United Kingdom",
    gbr: "United Kingdom",
    "united kingdom": "United Kingdom",
    sa: "Saudi Arabia",
    ksa: "Saudi Arabia",
    "saudi arabia": "Saudi Arabia",
    ae: "United Arab Emirates",
    uae: "United Arab Emirates",
    "united arab emirates": "United Arab Emirates",
    ca: "Canada",
    canada: "Canada",
    it: "Italy",
    italy: "Italy",
    nl: "Netherlands",
    netherlands: "Netherlands",
    tr: "Turkey",
    turkey: "Turkey",
    in: "India",
    india: "India",
    jp: "Japan",
    japan: "Japan",
    remote: "Remote",
};

const CANONICAL_TO_ALIASES: Record<string, string[]> = {
    Egypt: ["Egypt", "EG", "EGY"],
    France: ["France", "FR", "FRA"],
    Germany: ["Germany", "DE", "DEU"],
    "United States": ["United States", "US", "USA", "United States of America"],
    "United Kingdom": ["United Kingdom", "UK", "GB", "GBR"],
    "Saudi Arabia": ["Saudi Arabia", "SA", "KSA"],
    "United Arab Emirates": ["United Arab Emirates", "AE", "UAE"],
    Canada: ["Canada", "CA"],
    Italy: ["Italy", "IT"],
    Netherlands: ["Netherlands", "NL"],
    Turkey: ["Turkey", "TR"],
    India: ["India", "IN"],
    Japan: ["Japan", "JP"],
    Remote: ["Remote"],
};

function canonicalCountry(raw: string | null | undefined): string | null {
    const trimmed = (raw ?? "").trim();
    if (!trimmed) return null;
    return COUNTRY_TO_CANONICAL[trimmed.toLowerCase()] ?? trimmed;
}

function expandCountryAliases(values: string[]): string[] {
    const expanded = new Set<string>();
    for (const value of values) {
        const canonical = canonicalCountry(value);
        if (!canonical) continue;
        expanded.add(value.trim());
        expanded.add(canonical);
        for (const alias of CANONICAL_TO_ALIASES[canonical] ?? []) {
            expanded.add(alias);
        }
    }
    return [...expanded];
}

type JobFacetKey = "countries" | "disciplines" | "companies" | "source";

interface JobFilterState {
    search?: string;
    country?: string;
    discipline?: string;
    company?: string;
    source?: string;
    type?: string;
    seniority?: string;
    countries: string[];
    disciplines: string[];
    companyIds: number[];
}

function queryString(value: unknown): string | undefined {
    if (Array.isArray(value)) {
        return queryString(value[0]);
    }
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function parseJobFilters(query: Record<string, unknown>): JobFilterState {
    return {
        search: queryString(query.search),
        country: queryString(query.country),
        discipline: queryString(query.discipline),
        company: queryString(query.company),
        source: queryString(query.source),
        type: queryString(query.type),
        seniority: queryString(query.seniority),
        countries: readFacetValues(query.countries),
        disciplines: readFacetValues(query.disciplines),
        companyIds: readFacetValues(query.companyIds)
            .filter(value => /^[1-9]\d*$/.test(value) && Number(value) <= 2_147_483_647)
            .map(Number),
    };
}

function buildJobWhere(filters: JobFilterState, omit?: JobFacetKey): any {
    const { search, country, discipline, company, source, type, seniority, countries, disciplines, companyIds } = filters;

    return {
        ...(search && {
            OR: [
                {
                    title: {
                        contains: search,
                        mode: "insensitive" as const,
                    },
                },
                {
                    description: {
                        contains: search,
                        mode: "insensitive" as const,
                    },
                },
                {
                    requirements: {
                        contains: search,
                        mode: "insensitive" as const,
                    },
                },
            ],
        }),

        ...(omit !== "disciplines" &&
            (disciplines.length ? { industry: { in: disciplines, mode: "insensitive" } } : discipline && {
                industry: {
                    contains: discipline,
                    mode: "insensitive" as const,
                },
            })),

        ...(omit !== "source" && source && {
            source: {
                equals: source.trim(),
                mode: "insensitive" as const,
            },
        }),

        ...(type && {
            type: type as any,
        }),

        ...(seniority && {
            seniority: seniority as any,
        }),

        ...(omit !== "companies" && companyIds.length && { companyId: { in: companyIds } }),

        ...(omit !== "companies" && company && {
            // Keep company matching separate from the keyword search OR.
            AND: [
                {
                    OR: [
                        ...(isNaN(parseInt(company, 10))
                            ? []
                            : [{ companyId: parseInt(company, 10) }]),
                        {
                            company: {
                                name: {
                                    contains: company,
                                    mode: "insensitive" as const,
                                },
                            },
                        },
                    ],
                },
            ],
        }),

        ...(omit !== "countries" &&
            (countries.length ? { branch: { country: { in: expandCountryAliases(countries), mode: "insensitive" } } } : country && {
                branch: {
                    country: {
                        contains: country,
                        mode: "insensitive" as const,
                    },
                },
            })),
    };
}

export const getJobFacets: RequestHandler = asyncHandler(async (req, res) => {
    const filters = parseJobFilters((req.query ?? {}) as Record<string, unknown>);

    const [jobsWithBranch, disciplineRows, companies, sourceRows] = await Promise.all([
        db.job.findMany({
            where: buildJobWhere(filters, "countries"),
            select: {
                branch: { select: { country: true } },
            },
        }),
        db.job.findMany({
            where: buildJobWhere(filters, "disciplines"),
            select: { industry: true },
        }),
        db.company.findMany({
            where: { jobs: { some: buildJobWhere(filters, "companies") } },
            select: { id: true, name: true },
            orderBy: [{ name: "asc" }, { id: "asc" }],
        }),
        db.job.findMany({
            where: buildJobWhere(filters, "source"),
            select: { source: true },
        }),
    ]);

    const countryCounts: Record<string, number> = {};
    for (const row of jobsWithBranch) {
        const name = canonicalCountry(row.branch?.country);
        if (name) {
            countryCounts[name] = (countryCounts[name] ?? 0) + 1;
        }
    }
    const countries = Object.keys(countryCounts).sort((a, b) => a.localeCompare(b));
    const sourceValues = catalogFacetValues(sourceRows.map(row => row.source));

    res.json({ success: true, data: {
        countries,
        countryCounts,
        disciplines: catalogFacetValues(disciplineRows.map(row => row.industry)),
        companies,
        sources: sourceValues.length > 0 ? sourceValues : ["linkedin", "wuzzuf"],
    } });
});

export const getJobsController = async (req, res) => {
    try {
        const {
            page = "1",
            limit = "10",
            sortBy = "id",
            sortOrder = "asc",
        } = req.query;

        const pageNumber = Math.max(1, parseInt(page as string, 10) || 1);
        const limitNumber = Math.min(
            100,
            Math.max(1, parseInt(limit as string, 10) || 10)
        );

        const allowedSortFields = [
            "id",
            "title",
            "industry",
            "type",
            "seniority",
            "postedAt",
        ];

        const sortField = allowedSortFields.includes(sortBy as string)
            ? (sortBy as string)
            : "postedAt";

        const sortDirection = sortOrder === "asc" ? "asc" : "desc";

        const filters = parseJobFilters((req.query ?? {}) as Record<string, unknown>);
        const where: any = buildJobWhere(filters);

        const [jobs, total] = await Promise.all([
            db.job.findMany({
                where,
                take: limitNumber,
                skip: (pageNumber - 1) * limitNumber,
                orderBy: {
                    [sortField]: sortDirection,
                },
                include: {
                    company: {
                        select: {
                            id: true,
                            name: true,
                            website: true,
                            headquartersCountry: true,
                        },
                    },
                    branch: {
                        select: {
                            id: true,
                            city: true,
                            country: true,
                        },
                    },
                },
            }),

            db.job.count({ where }),
        ]);

        return res.status(200).json({
            success: true,
            data: jobs,
            pagination: {
                total,
                page: pageNumber,
                limit: limitNumber,
                totalPages: Math.ceil(total / limitNumber),
            },
            message: "Jobs fetched successfully",
        });
    } catch (error) {
        console.error("Error fetching jobs:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

export const getJobByIdController = async (req, res) => {
    try {
        const { id } = req.params;
        const jobId = parseInt(id, 10);

        if (isNaN(jobId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid job ID provided",
            });
        }

        const job = await db.job.findUnique({
            where: { id: jobId },
            include: {
                company: true,
                branch: true,
                applications: true,
            },
        });

        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job not found",
            });
        }

        return res.status(200).json({
            success: true,
            data: job,
            message: "Job fetched successfully",
        });
    } catch (error) {
        console.error("Error fetching job by ID:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

export const createJobController = async (req, res) => {
    try {
        const {
            companyId,
            branchId,
            title,
            industry,
            domains,
            type,
            seniority,
            description,
            requirements,
            salary,
            applyLink,
        } = req.body;

        if (!title || typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "Job title is required",
            });
        }

        const parsedCompanyId = parseInt(companyId, 10);
        const parsedBranchId = parseInt(branchId, 10);

        if (isNaN(parsedCompanyId) || isNaN(parsedBranchId)) {
            return res.status(400).json({
                success: false,
                message: "Valid companyId and branchId are required",
            });
        }

        const [companyExists, branchExists] = await Promise.all([
            db.company.findUnique({ where: { id: parsedCompanyId } }),
            db.companyBranch.findUnique({ where: { id: parsedBranchId } }),
        ]);

        if (!companyExists) {
            return res.status(404).json({
                success: false,
                message: "Associated company not found",
            });
        }

        if (!branchExists) {
            return res.status(404).json({
                success: false,
                message: "Associated branch not found",
            });
        }

        const newJob = await db.job.create({
            data: {
                companyId: parsedCompanyId,
                branchId: parsedBranchId,
                title: title.trim(),
                industry: industry ? String(industry).trim() : null,
                domains: domains ?? null,
                type: type ?? null,
                seniority: seniority ?? null,
                description: description ? String(description).trim() : null,
                requirements: requirements ? String(requirements).trim() : null,
                salary: salary ? String(salary).trim() : null,
                applyLink: applyLink ? String(applyLink).trim() : null,
            },
        });

        return res.status(201).json({
            success: true,
            data: newJob,
            message: "Job created successfully",
        });
    } catch (error) {
        console.error("Error creating job:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

export const updateJobController = async (req, res) => {
    try {
        const { id } = req.params;
        const jobId = parseInt(id, 10);

        if (isNaN(jobId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid job ID provided",
            });
        }

        const existingJob = await db.job.findUnique({
            where: { id: jobId },
        });

        if (!existingJob) {
            return res.status(404).json({
                success: false,
                message: "Job not found",
            });
        }

        const {
            companyId,
            branchId,
            title,
            industry,
            domains,
            type,
            seniority,
            description,
            requirements,
            salary,
            applyLink,
        } = req.body;

        const updatedJob = await db.job.update({
            where: { id: jobId },
            data: {
                ...(companyId !== undefined && {
                    companyId: parseInt(companyId, 10),
                }),
                ...(branchId !== undefined && {
                    branchId: parseInt(branchId, 10),
                }),
                ...(title !== undefined && { title: title.trim() }),
                ...(industry !== undefined && {
                    industry: industry ? String(industry).trim() : null,
                }),
                ...(domains !== undefined && { domains: domains ?? null }),
                ...(type !== undefined && { type: type ?? null }),
                ...(seniority !== undefined && { seniority: seniority ?? null }),
                ...(description !== undefined && {
                    description: description ? String(description).trim() : null,
                }),
                ...(requirements !== undefined && {
                    requirements: requirements ? String(requirements).trim() : null,
                }),
                ...(salary !== undefined && {
                    salary: salary ? String(salary).trim() : null,
                }),
                ...(applyLink !== undefined && {
                    applyLink: applyLink ? String(applyLink).trim() : null,
                }),
            },
        });

        return res.status(200).json({
            success: true,
            data: updatedJob,
            message: "Job updated successfully",
        });
    } catch (error) {
        console.error("Error updating job:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

export const deleteJobController = async (req, res) => {
    try {
        const { id } = req.params;
        const jobId = parseInt(id, 10);

        if (isNaN(jobId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid job ID provided",
            });
        }

        const existingJob = await db.job.findUnique({
            where: { id: jobId },
        });

        if (!existingJob) {
            return res.status(404).json({
                success: false,
                message: "Job not found",
            });
        }

        await db.job.delete({
            where: { id: jobId },
        });

        return res.status(200).json({
            success: true,
            message: "Job deleted successfully",
        });
    } catch (error) {
        console.error("Error deleting job:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};
export const recordJobVisitController = async (req, res) => {
    try {
        const { incrementJobVisits } = await import("../../lib/jobsDb.js");
        const id = req.params?.id || req.body?.id;
        if (!id) {
            return res.status(400).json({ success: false, message: "Job ID is required" });
        }
        const result = await incrementJobVisits(id);
        if (result.notFound) {
            return res.status(404).json({ success: false, message: "Job not found" });
        }
        return res.status(200).json(result);
    } catch (error) {
        console.error("Error recording job visit:", error);
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
};

export const markJobTakenController = async (req, res) => {
    try {
        const { markJobAsTaken } = await import("../../lib/jobsDb.js");
        const id = req.params?.id || req.body?.id;
        if (!id) {
            return res.status(400).json({ success: false, message: "Job ID is required" });
        }
        const result = await markJobAsTaken(id);
        return res.status(200).json(result);
    } catch (error) {
        console.error("Error marking job as taken:", error);
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
};

export const insertBatchJobsController = async (req, res) => {
    try {
        const { insertBatchJobs } = await import("../../lib/jobsDb.js");
        const jobs = Array.isArray(req.body) ? req.body : req.body?.jobs;
        if (!jobs || !Array.isArray(jobs)) {
            return res.status(400).json({ success: false, message: "Expected an array of jobs" });
        }
        const result = await insertBatchJobs(jobs);
        return res.status(201).json(result);
    } catch (error) {
        console.error("Error inserting batch jobs:", error);
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
};
