import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../db/db_config.js";
import { getProjectFacets } from "./projectsController.js";

vi.mock("../../db/db_config.js", () => ({
    db: {
        graduationProject: {
            findMany: vi.fn(),
            count: vi.fn(),
        },
        $queryRaw: vi.fn(),
    },
}));

function mockRes() {
    return {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
    };
}

describe("project facets", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("narrows university and field options using active filters", async () => {
        vi.mocked(db.$queryRaw).mockResolvedValueOnce([{ id: 1 }, { id: 2 }] as never);
        vi.mocked(db.graduationProject.findMany).mockImplementation((async (args: any) => {
            if (args.select?.university) {
                return [
                    { university: "Mansoura" },
                    { university: "Cairo" },
                    { university: "Unknown" },
                ];
            }
            return [
                { domains: ["Food Science", "AI"] },
                { domains: "Food Science, Nutrition" },
                { domains: { nested: "ignored" } },
            ];
        }) as never);

        const res = mockRes();
        await getProjectFacets(
            {
                query: {
                    universities: ["Mansoura"],
                    projectFields: ["Food Science"],
                    sponsorship: "sponsored",
                },
            } as never,
            res as never,
            vi.fn(),
        );

        const calls = vi.mocked(db.graduationProject.findMany).mock.calls;
        expect(calls).toHaveLength(2);

        const universityWhere = calls[0]![0].where as Record<string, unknown>;
        expect(universityWhere.id).toEqual({ in: [1, 2] });
        expect(universityWhere.isSponsored).toBe(true);
        expect(universityWhere.university).toBeUndefined();

        const fieldWhere = calls[1]![0].where as Record<string, unknown>;
        expect(fieldWhere.university).toEqual({
            in: ["Mansoura"],
            mode: "insensitive",
        });
        expect(fieldWhere.isSponsored).toBe(true);
        expect(fieldWhere.id).toBeUndefined();

        expect(res.json).toHaveBeenCalledWith({
            success: true,
            data: {
                universities: ["Cairo", "Mansoura"],
                fields: ["AI", "Food Science", "Nutrition"],
            },
        });
    });

    it("rejects invalid year ranges", async () => {
        const res = mockRes();
        await getProjectFacets(
            { query: { fromYear: "2025", toYear: "2024" } } as never,
            res as never,
            vi.fn(),
        );

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            message: "Invalid year range",
        });
    });
});
