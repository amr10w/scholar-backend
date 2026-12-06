import type { Request, Response } from "express";
import { expect, it, vi } from "vitest";
import { db } from "../../db/db_config.js";
import { getCompaniesController, getCompanyFacets } from "./companiesController.js";

const { groupBy } = vi.hoisted(() => ({ groupBy: vi.fn() }));

vi.mock("../../db/db_config.js", () => ({
    db: { company: { findMany: vi.fn(), count: vi.fn(), groupBy } },
}));

it("uses the listing's combined search, category, size, and country filters for company options", async () => {
    const query = {
        search: "chip",
        industry: "Design",
        size: "51-200",
        countries: ["Egypt", "Germany"],
        page: "2",
    };
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    vi.mocked(db.company.findMany).mockResolvedValue([]);
    vi.mocked(db.company.count).mockResolvedValue(0);
    groupBy.mockResolvedValue([
        { headquartersCountry: "EG", industry: "Design", size: "51-200", _count: { _all: 2 } },
        { headquartersCountry: "Egypt", industry: "Design", size: "51-200", _count: { _all: 4 } },
    ]);

    await getCompaniesController({ query }, response);
    const { where } = vi.mocked(db.company.findMany).mock.calls[0][0];
    const next = vi.fn();
    await getCompanyFacets({ query } as unknown as Request, response as unknown as Response, next);

    expect(next).not.toHaveBeenCalled();
    expect(where).toMatchObject({
        industry: { contains: "Design", mode: "insensitive" },
        size: { equals: "51-200", mode: "insensitive" },
        headquartersCountry: {
            in: expect.arrayContaining(["Egypt", "EG", "Germany", "DE"]),
            mode: "insensitive",
        },
    });
    expect(db.company.groupBy).toHaveBeenCalledWith({
        by: ["headquartersCountry", "industry", "size"],
        where,
        _count: { _all: true },
    });
    expect(response.json).toHaveBeenLastCalledWith({ success: true, data: {
        countries: ["Egypt"],
        countryCounts: { Egypt: 6 },
        categories: ["Design"],
        sizes: ["51-200"],
    } });
});
