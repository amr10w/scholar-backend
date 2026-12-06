import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { db } from "../../db/db_config.js";
import { getJobFacets, getJobsController } from "./jobsController.js";

const { groupBy } = vi.hoisted(() => ({ groupBy: vi.fn() }));

vi.mock("../../db/db_config.js", () => ({
    db: {
        job: { findMany: vi.fn(), count: vi.fn(), groupBy },
        companyBranch: { findMany: vi.fn() },
        company: { findMany: vi.fn() },
    },
}));

async function listJobs(query: Record<string, string | string[]>) {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await getJobsController({ query }, res);
    return res;
}

describe("jobs listing", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(db.job.findMany).mockResolvedValue([]);
        vi.mocked(db.job.count).mockResolvedValue(0);
    });

    it("keeps keyword search when filtering by company name", async () => {
        const res = await listJobs({ search: "FPGA", company: "Siemens", country: "Egypt" });
        const { where } = vi.mocked(db.job.findMany).mock.calls[0][0];

        expect(where.OR).toEqual(expect.arrayContaining([
            { title: { contains: "FPGA", mode: "insensitive" } },
            { requirements: { contains: "FPGA", mode: "insensitive" } },
        ]));
        expect(where.AND).toEqual([{ OR: [{ company: { name: { contains: "Siemens", mode: "insensitive" } } }] }]);
        expect(where.branch).toEqual({ country: { contains: "Egypt", mode: "insensitive" } });
        expect(db.job.count).toHaveBeenCalledWith({ where });
        expect(res.status).toHaveBeenCalledWith(200);
    });

    it("supports company ID matching alongside keyword search", async () => {
        await listJobs({ search: "Analog", company: "42" });
        const { where } = vi.mocked(db.job.findMany).mock.calls[0][0];

        expect(where.OR).toEqual(expect.arrayContaining([
            { title: { contains: "Analog", mode: "insensitive" } },
        ]));
        expect(where.AND).toEqual([{ OR: [
            { companyId: 42 },
            { company: { name: { contains: "42", mode: "insensitive" } } },
        ] }]);
    });

    it("falls back from an unsupported sort field to the actual posted date field", async () => {
        await listJobs({ sortBy: "createdAt", sortOrder: "desc", page: "2", limit: "12" });
        expect(db.job.findMany).toHaveBeenCalledWith(expect.objectContaining({
            orderBy: { postedAt: "desc" }, take: 12, skip: 12,
        }));
    });

    it("filters by source case-insensitively and expands country aliases for map selection", async () => {
        await listJobs({ source: "linkedin", countries: "Egypt" });
        const { where } = vi.mocked(db.job.findMany).mock.calls[0][0];

        expect(where.source).toEqual({ equals: "linkedin", mode: "insensitive" });
        expect(where.branch).toEqual({
            country: { in: expect.arrayContaining(["Egypt", "EG"]), mode: "insensitive" },
        });
    });

    it("uses the listing filters for job options and country counts", async () => {
        const query = {
            search: "RTL",
            countries: ["Brazil", "Mexico"],
            type: "fullTime",
            page: "3",
        };
        await listJobs(query);
        const { where } = vi.mocked(db.job.findMany).mock.calls[0][0];
        groupBy.mockResolvedValue([
            { industry: "Digital", source: "linkedin", type: "fullTime", seniority: "junior" },
        ]);
        vi.mocked(db.companyBranch.findMany).mockResolvedValue([
            { country: "BR", _count: { jobs: 12 } },
            { country: "Brazil", _count: { jobs: 3 } },
        ] as never);
        vi.mocked(db.company.findMany).mockResolvedValue([{ id: 4, name: "Example" }] as never);
        const response = { json: vi.fn() };
        const next = vi.fn();

        await getJobFacets({ query } as unknown as Request, response as unknown as Response, next);

        expect(next).not.toHaveBeenCalled();
        expect(where.branch).toEqual({
            country: {
                in: expect.arrayContaining(["Brazil", "BR", "Mexico", "MX"]),
                mode: "insensitive",
            },
        });
        expect(db.job.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where }));
        expect(db.companyBranch.findMany).toHaveBeenCalledWith({
            where: { jobs: { some: where } },
            select: {
                country: true,
                _count: { select: { jobs: { where } } },
            },
        });
        expect(db.company.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: { jobs: { some: where } },
        }));
        expect(response.json).toHaveBeenCalledWith({ success: true, data: {
            countries: ["Brazil"],
            countryCounts: { Brazil: 15 },
            disciplines: ["Digital"],
            companies: [{ id: 4, name: "Example" }],
            sources: ["linkedin"],
            types: ["fullTime"],
            seniorities: ["junior"],
        } });
    });
});
