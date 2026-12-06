import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { db } from "../../db/db_config.js";
import { getPublicationFiltersController, getPublicationsController } from "./publicationsController.js";
import { publicationMetricOrder } from "./publicationFilters.js";

const { groupBy } = vi.hoisted(() => ({ groupBy: vi.fn() }));

vi.mock("../../db/db_config.js", () => ({
    db: {
        publicationSubCategory: { findMany: vi.fn() },
        academicPublication: { findMany: vi.fn(), groupBy, count: vi.fn() },
    },
}));

function response() {
    return { status: vi.fn().mockReturnThis(), json: vi.fn() };
}

describe("publication facets", () => {
    it("uses the list's filter for subjects, grouped fields, and latest quartiles", async () => {
        const req = { query: { search: "  signal  ", categoryIds: "12" } } as unknown as Request;
        const filters = response();
        const list = response();
        const next = vi.fn();
        const { academicPublication, publicationSubCategory } = db;
        vi.mocked(publicationSubCategory.findMany).mockResolvedValue([]);
        groupBy.mockResolvedValue([]);
        vi.mocked(academicPublication.findMany)
            .mockResolvedValueOnce([{ yearlyMetrics: [{ quartile: "Q2" }] }] as never)
            .mockResolvedValueOnce([]);
        vi.mocked(academicPublication.count).mockResolvedValue(1);

        await getPublicationFiltersController(req, filters as unknown as Response, next);
        await getPublicationsController(req, list);

        const where = vi.mocked(academicPublication.count).mock.calls[0][0].where;
        expect(next).not.toHaveBeenCalled();
        expect(where).toMatchObject({ subCategoryId: { in: [12] } });
        expect(where.OR).toContainEqual({ title: { contains: "signal", mode: "insensitive" } });
        expect(publicationSubCategory.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: { publications: { some: where } },
        }));
        expect(academicPublication.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where }));
        expect(academicPublication.findMany).toHaveBeenNthCalledWith(1, {
            where,
            select: {
                yearlyMetrics: { orderBy: publicationMetricOrder, take: 1, select: { quartile: true } },
            },
        });
        expect(filters.json).toHaveBeenCalledWith({
            success: true,
            data: { subjects: [], publicationTypes: [], accessModels: [], publishers: [], quartiles: ["Q2"] },
        });
    });
});
