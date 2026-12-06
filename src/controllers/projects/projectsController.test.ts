import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { db } from "../../db/db_config.js";
import { getProjectFacets, getProjectsController, getProjectYears } from "./projectsController.js";

const { groupBy } = vi.hoisted(() => ({ groupBy: vi.fn() }));

vi.mock("../../db/db_config.js", () => ({
    db: {
        graduationProject: { findMany: vi.fn(), groupBy, count: vi.fn() },
        $queryRaw: vi.fn(),
    },
}));

function response() {
    return { status: vi.fn().mockReturnThis(), json: vi.fn() };
}

describe("project facets", () => {
    it("applies the selected year to categorical choices and keeps matching years available", async () => {
        const req = {
            query: { universities: ["Cairo University"], sponsorship: "sponsored", fromYear: "2024" },
        } as unknown as Request;
        const facets = response();
        const years = response();
        const list = response();
        const next = vi.fn();
        vi.mocked(db.graduationProject.findMany)
            .mockResolvedValueOnce([{ id: 42, university: "Cairo University", isSponsored: true }] as never)
            .mockResolvedValueOnce([]);
        vi.mocked(db.graduationProject.count).mockResolvedValue(1);
        vi.mocked(db.$queryRaw).mockResolvedValueOnce([{ field: "Robotics" }]);
        groupBy.mockResolvedValueOnce([
            { postedAt: new Date("2022-04-01"), _count: { postedAt: 1 } },
            { postedAt: new Date("2024-11-01"), _count: { postedAt: 2 } },
            { postedAt: new Date("2024-12-01"), _count: { postedAt: 1 } },
        ]);

        await getProjectFacets(req, facets as unknown as Response, next);
        await getProjectYears(req, years as unknown as Response, next);
        await getProjectsController(req, list);

        const matchingProjects = {
            university: { in: ["Cairo University"], mode: "insensitive" },
            isSponsored: true,
        };
        const where = {
            ...matchingProjects,
            postedAt: { gte: new Date("2024-01-01"), lt: undefined },
        };
        expect(next).not.toHaveBeenCalled();
        expect(db.graduationProject.findMany).toHaveBeenNthCalledWith(1, {
            where,
            select: { id: true, university: true, isSponsored: true },
        });
        expect(db.graduationProject.count).toHaveBeenCalledWith({ where });
        expect(db.graduationProject.groupBy).toHaveBeenCalledWith(expect.objectContaining({
            where: { ...matchingProjects, postedAt: { gte: new Date("0001-01-01"), lt: new Date("+010000-01-01") } },
        }));
        expect(facets.json).toHaveBeenCalledWith({
            success: true,
            data: { universities: ["Cairo University"], fields: ["Robotics"], sponsorships: ["sponsored"] },
        });
        expect(years.json).toHaveBeenCalledWith({
            success: true,
            data: [2022, 2024],
            counts: [{ year: 2022, count: 1 }, { year: 2024, count: 3 }],
        });
    });
});
