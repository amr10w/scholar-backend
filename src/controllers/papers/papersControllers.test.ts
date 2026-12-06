import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { db } from "../../db/db_config.js";
import { getPapersController, getPaperYears } from "./papersControllers.js";

const { groupBy } = vi.hoisted(() => ({ groupBy: vi.fn() }));

vi.mock("../../db/db_config.js", () => ({
    db: { researchPaper: { groupBy, findMany: vi.fn(), count: vi.fn() } },
}));

describe("paper year options", () => {
    it("uses the keyword search without restricting the selected year range", async () => {
        const req = { query: { search: " lithography ", fromYear: "2023" } } as unknown as Request;
        const yearResponse = { json: vi.fn() };
        const listResponse = { status: vi.fn().mockReturnThis(), json: vi.fn() };
        const next = vi.fn();
        groupBy.mockResolvedValue([{ publicationYear: 2021, _count: { _all: 2 } }]);
        vi.mocked(db.researchPaper.findMany).mockResolvedValue([]);
        vi.mocked(db.researchPaper.count).mockResolvedValue(0);

        await getPaperYears(req, yearResponse as unknown as Response, next);
        await getPapersController(req, listResponse);

        const { where } = vi.mocked(db.researchPaper.count).mock.calls[0][0];
        expect(next).not.toHaveBeenCalled();
        expect(where.OR).toContainEqual({ title: { contains: "lithography", mode: "insensitive" } });
        expect(where.publicationYear).toMatchObject({ gte: 2023 });
        expect(groupBy).toHaveBeenCalledWith(expect.objectContaining({
            where: { OR: where.OR, publicationYear: { gt: 0, lte: 9999 } },
        }));
        expect(yearResponse.json).toHaveBeenCalledWith({
            success: true,
            data: [2021],
            counts: [{ year: 2021, count: 2 }],
        });
    });
});
