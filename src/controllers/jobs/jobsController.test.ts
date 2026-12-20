import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../db/db_config.js";
import { getJobFacets, getJobsController } from "./jobsController.js";

vi.mock("../../db/db_config.js", () => ({
    db: {
        job: { findMany: vi.fn(), count: vi.fn() },
        company: { findMany: vi.fn() },
    },
}));

async function listJobs(query: Record<string, string>) {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await getJobsController({ query }, res);
    return res;
}

describe("jobs listing", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(db.job.findMany).mockResolvedValue([]);
        vi.mocked(db.job.count).mockResolvedValue(0);
        vi.mocked(db.company.findMany).mockResolvedValue([]);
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
        expect(where.branch.country.in).toEqual(expect.arrayContaining(["Egypt", "EG"]));
    });
});

describe("job facets", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("narrows country, discipline, company, and source options from active filters", async () => {
        vi.mocked(db.job.findMany)
            .mockResolvedValueOnce([
                { branch: { country: "EG" } },
                { branch: { country: "AE" } },
            ] as never)
            .mockResolvedValueOnce([
                { industry: "AI" },
                { industry: "Physical Design" },
                { industry: "unknown" },
            ] as never)
            .mockResolvedValueOnce([
                { source: "linkedin" },
                { source: "wuzzuf" },
            ] as never);
        vi.mocked(db.company.findMany).mockResolvedValueOnce([
            { id: 1, name: "ST" },
        ] as never);

        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
        await getJobFacets(
            {
                query: {
                    disciplines: ["AI"],
                    countries: ["Egypt"],
                    companyIds: ["1"],
                    source: "linkedin",
                },
            } as never,
            res as never,
            vi.fn(),
        );

        const findManyCalls = vi.mocked(db.job.findMany).mock.calls.map(([args]) => args);
        expect(findManyCalls).toHaveLength(3);

        // Country facet ignores its own filter, but keeps the other active filters.
        const countryWhere = findManyCalls[0]!.where as Record<string, unknown>;
        expect(countryWhere.industry).toEqual({ in: ["AI"], mode: "insensitive" });
        expect(countryWhere.source).toEqual({ equals: "linkedin", mode: "insensitive" });
        expect(countryWhere.branch).toBeUndefined();

        // Discipline facet ignores its own filter, but keeps the country/source/company filters.
        const disciplineWhere = findManyCalls[1]!.where as Record<string, unknown>;
        expect(disciplineWhere.industry).toBeUndefined();
        expect(disciplineWhere.branch).toBeDefined();
        expect(disciplineWhere.source).toEqual({ equals: "linkedin", mode: "insensitive" });

        // Source facet ignores its own filter.
        const sourceWhere = findManyCalls[2]!.where as Record<string, unknown>;
        expect(sourceWhere.source).toBeUndefined();
        expect(sourceWhere.industry).toEqual({ in: ["AI"], mode: "insensitive" });

        // Company facet ignores its own company filter, keeping the rest.
        const companyArgs = vi.mocked(db.company.findMany).mock.calls[0]![0];
        expect(companyArgs.where).toEqual({
            jobs: {
                some: expect.objectContaining({
                    industry: { in: ["AI"], mode: "insensitive" },
                    source: { equals: "linkedin", mode: "insensitive" },
                }),
            },
        });
        expect((companyArgs.where as { jobs: { some: Record<string, unknown> } }).jobs.some.companyId).toBeUndefined();

        expect(res.json).toHaveBeenCalledWith({
            success: true,
            data: {
                countries: ["Egypt", "United Arab Emirates"],
                countryCounts: { Egypt: 1, "United Arab Emirates": 1 },
                disciplines: ["AI", "Physical Design"],
                companies: [{ id: 1, name: "ST" }],
                sources: ["linkedin", "wuzzuf"],
            },
        });
    });
});
