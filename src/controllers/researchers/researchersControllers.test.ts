import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../db/db_config.js";
import {
    createResearcherController,
    deleteResearcherController,
    extractScholarId,
    getResearcherByIdController,
    getResearcherFacets,
    getResearchersController,
    invalidateResearcherFacetsCache,
    serializeUniversityStaff,
    updateResearcherController,
} from "./researchersControllers.js";

vi.mock("../../db/db_config.js", () => ({
    db: {
        universityStaff: {
            findMany: vi.fn(),
            count: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
        university: { upsert: vi.fn() },
        faculty: { upsert: vi.fn() },
        department: { upsert: vi.fn() },
        $queryRaw: vi.fn(),
    },
}));

function makeStaffRow(overrides: Record<string, unknown> = {}) {
    return {
        id: 42,
        name: "Ahmed Abdel Meguid",
        email: "a_meguid@aucegypt.edu",
        alternativeEmail: null,
        mobile: "01000000000",
        title: "Professor",
        degree: "PhD",
        universityId: 2,
        university: { id: 2, name: "AUC", shortName: "AUC" },
        facultyId: 3,
        faculty: { id: 3, name: "Main" },
        departmentId: 4,
        department: { id: 4, name: "Department of Accounting" },
        universityProfileLink: "https://www.aucegypt.edu/fac/ahmed-abdel-meguid",
        cvLink: null,
        researchGateLink: null,
        googleScholarLink: "https://scholar.google.com/citations?hl=en&user=XhbyPNEAAAAJ",
        academiaLink: null,
        linkedInLink: "https://eg.linkedin.com/in/ahmed",
        youtubeLink: null,
        orcidLink: "https://orcid.org/0009-0001-7235-4591",
        scopusLink: "https://www.scopus.com/authid/detail.uri?authorId=123",
        titleProfile: null,
        facultyProfile: null,
        citations: 677,
        researchInterests: ["Accounting", "Auditing", "Corporate Governance"],
        bio: "Professor of Accounting at AUC.",
        otherUrl: null,
        _count: { researchPapers: 2 },
        createdAt: new Date("2026-11-29T00:00:00.000Z"),
        updatedAt: new Date("2026-11-29T00:00:00.000Z"),
        ...overrides,
    };
}

function mockRes() {
    const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
    };
    return res;
}

describe("researchersControllers (universityStaff)", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        invalidateResearcherFacetsCache();
        vi.mocked(db.universityStaff.findMany).mockResolvedValue([]);
        vi.mocked(db.universityStaff.count).mockResolvedValue(0);
    });

    it("extracts Google Scholar user IDs cleanly from full URLs", () => {
        expect(
            extractScholarId("https://scholar.google.com/citations?hl=en&user=XhbyPNEAAAAJ"),
        ).toBe("XhbyPNEAAAAJ");
        expect(extractScholarId("https://scholar.google.com/citations?hl=en")).toBeNull();
        expect(extractScholarId("not-a-url")).toBeNull();
        expect(extractScholarId(null)).toBeNull();
    });

    it("serializes UniversityStaff with rich fields, backward-compatible aliases, and hides private mobile", () => {
        const serialized = serializeUniversityStaff(
            makeStaffRow({
                researchPapers: [
                    { id: 10, title: "Paper 1", putCode: 987654321n, publicationYear: 2025 },
                ],
            }),
        );

        expect(serialized).toMatchObject({
            id: 42,
            name: "Ahmed Abdel Meguid",
            firstName: "Ahmed",
            lastName: "Abdel Meguid",
            title: "Professor",
            degree: "PhD",
            institutionName: "AUC",
            faculty: null, // "Main" is filtered out as a generic placeholder
            affiliation: null,
            department: "Department of Accounting",
            mainTopic: "Accounting",
            subtopics: ["Accounting", "Auditing", "Corporate Governance"],
            researchInterests: ["Accounting", "Auditing", "Corporate Governance"],
            citations: 677,
            bio: "Professor of Accounting at AUC.",
            papersCount: 2,
            scholarId: "XhbyPNEAAAAJ",
            googleScholarLink: "https://scholar.google.com/citations?hl=en&user=XhbyPNEAAAAJ",
            linkedInLink: "https://eg.linkedin.com/in/ahmed",
            linkedinUrl: "https://eg.linkedin.com/in/ahmed",
            orcidLink: "https://orcid.org/0009-0001-7235-4591",
            scopusLink: "https://www.scopus.com/authid/detail.uri?authorId=123",
            researchPapers: [
                { id: 10, title: "Paper 1", putCode: "987654321", publicationYear: 2025 },
            ],
        });
        expect("mobile" in serialized).toBe(false);
    });

    it("defaults to citations desc (nulls last) and applies token name, university, faculty, and department filters", async () => {
        vi.mocked(db.universityStaff.findMany).mockResolvedValue([makeStaffRow() as never]);
        vi.mocked(db.universityStaff.count).mockResolvedValue(1);

        const res = mockRes();
        await getResearchersController(
            {
                query: {
                    page: "2",
                    limit: "12",
                    researcher: "Ahmed Meguid",
                    universities: ["AUC", "Cairo"],
                    faculties: ["Engineering"],
                    departments: ["Department of Accounting"],
                },
            },
            res,
        );

        const findArgs = vi.mocked(db.universityStaff.findMany).mock.calls[0][0];
        expect(findArgs.take).toBe(12);
        expect(findArgs.skip).toBe(12);
        expect(findArgs.orderBy).toEqual([
            { citations: { sort: "desc", nulls: "last" } },
            { id: "asc" },
        ]);
        expect(findArgs.where.AND).toEqual(
            expect.arrayContaining([
                { name: { contains: "Ahmed", mode: "insensitive" } },
                { name: { contains: "Meguid", mode: "insensitive" } },
                { university: { name: { in: ["AUC", "Cairo"], mode: "insensitive" } } },
                { faculty: { name: { in: ["Engineering"], mode: "insensitive" } } },
                { department: { name: { in: ["Department of Accounting"], mode: "insensitive" } } },
            ]),
        );

        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: true,
                pagination: { total: 1, page: 2, limit: 12, totalPages: 1 },
            }),
        );
    });

    it("filters by paper title and combines it with researcher name search", async () => {
        vi.mocked(db.universityStaff.findMany).mockResolvedValue([makeStaffRow() as never]);
        vi.mocked(db.universityStaff.count).mockResolvedValue(1);

        const res = mockRes();
        await getResearchersController(
            {
                query: {
                    researcher: "Ahmed Meguid",
                    paperTitle: "  solar cells  ",
                },
            },
            res,
        );

        const findArgs = vi.mocked(db.universityStaff.findMany).mock.calls[0][0];
        expect(findArgs.where).toEqual({
            AND: [
                { name: { contains: "Ahmed", mode: "insensitive" } },
                { name: { contains: "Meguid", mode: "insensitive" } },
                {
                    researchPapers: {
                        some: {
                            title: { contains: "solar cells", mode: "insensitive" },
                        },
                    },
                },
            ],
        });
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ success: true }),
        );
    });

    it("filters topics case-insensitively and short-circuits when no staff match", async () => {
        vi.mocked(db.$queryRaw).mockResolvedValueOnce([]);
        const res = mockRes();
        await getResearchersController({ query: { topics: ["NonExistentTopic"] } }, res);

        expect(db.universityStaff.findMany).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            data: [],
            pagination: { total: 0, page: 1, limit: 10, totalPages: 0 },
        });
    });

    it("returns and caches researcher facets including faculties", async () => {
        vi.mocked(db.universityStaff.findMany)
            .mockResolvedValueOnce([
                { university: { name: "AUC" } },
                { university: { name: "Cairo" } },
            ] as never)
            .mockResolvedValueOnce([{ faculty: { name: "Engineering" } }] as never)
            .mockResolvedValueOnce([{ department: { name: "Physics" } }] as never)
            .mockResolvedValueOnce([
                { researchInterests: ["Artificial Intelligence"] },
            ] as never);

        const res1 = mockRes();
        await getResearcherFacets({ query: {} } as never, res1 as never, vi.fn());
        expect(res1.json).toHaveBeenCalledWith({
            success: true,
            data: {
                topics: ["Artificial Intelligence"],
                departments: ["Physics"],
                faculties: ["Engineering"],
                universities: ["AUC", "Cairo"],
            },
        });
        expect(db.universityStaff.findMany).toHaveBeenCalledTimes(4);

        // Second call hits in-memory cache
        const res2 = mockRes();
        await getResearcherFacets({ query: {} } as never, res2 as never, vi.fn());
        expect(db.universityStaff.findMany).toHaveBeenCalledTimes(4);
    });

    it("narrows researcher facet options using the active filters", async () => {
        vi.mocked(db.$queryRaw).mockResolvedValueOnce([{ id: 7 }] as never);
        vi.mocked(db.universityStaff.findMany)
            .mockResolvedValueOnce([{ university: { name: "Mansoura" } }] as never)
            .mockResolvedValueOnce([{ faculty: { name: "Agriculture" } }] as never)
            .mockResolvedValueOnce([{ department: { name: "Food Industries" } }] as never)
            .mockResolvedValueOnce([
                { researchInterests: ["Food Science", "Food Chemistry", "unknown"] },
            ] as never);

        const res = mockRes();
        await getResearcherFacets(
            {
                query: {
                    topics: ["Food Science"],
                    universities: ["Mansoura"],
                },
            } as never,
            res as never,
            vi.fn(),
        );

        expect(res.json).toHaveBeenCalledWith({
            success: true,
            data: {
                topics: ["Food Chemistry", "Food Science"],
                departments: ["Food Industries"],
                faculties: ["Agriculture"],
                universities: ["Mansoura"],
            },
        });

        const calls = vi.mocked(db.universityStaff.findMany).mock.calls;
        expect(calls).toHaveLength(4);
        const whereConditions = (index: number) => {
            const where = calls[index][0].where as {
                AND?: Record<string, unknown>[];
            };
            return JSON.stringify(where?.AND ?? []);
        };

        // Universities facet keeps other universities selectable (own filter omitted)
        expect(whereConditions(0)).toContain('"id":{"in":[7]}');
        expect(whereConditions(0)).not.toContain("Mansoura");
        // Other facets are narrowed by both active filters
        expect(whereConditions(1)).toContain("Mansoura");
        expect(whereConditions(1)).toContain('"id":{"in":[7]}');
        expect(whereConditions(2)).toContain("Mansoura");
        // Topics facet keeps other topics selectable (own filter omitted),
        // while still applying the other active filters.
        expect(whereConditions(3)).toContain("Mansoura");
        expect(whereConditions(3)).not.toContain('"id":{"in":[7]}');
    });

    it("returns cached unfiltered facets but does not cache filtered facets", async () => {
        vi.mocked(db.$queryRaw).mockResolvedValue([{ id: 7 }] as never);
        vi.mocked(db.universityStaff.findMany).mockResolvedValue([] as never);
        const res1 = mockRes();
        await getResearcherFacets({ query: { topics: "Food Science" } } as never, res1 as never, vi.fn());
        const firstCount = vi.mocked(db.universityStaff.findMany).mock.calls.length;

        const res2 = mockRes();
        await getResearcherFacets({ query: { topics: "Food Science" } } as never, res2 as never, vi.fn());
        expect(vi.mocked(db.universityStaff.findMany).mock.calls.length).toBeGreaterThan(firstCount);
    });

    it("fetches researcher by id with 400/404 handling", async () => {
        const badRes = mockRes();
        await getResearcherByIdController({ params: { id: "abc" } }, badRes);
        expect(badRes.status).toHaveBeenCalledWith(400);

        vi.mocked(db.universityStaff.findUnique).mockResolvedValueOnce(null);
        const missingRes = mockRes();
        await getResearcherByIdController({ params: { id: "999" } }, missingRes);
        expect(missingRes.status).toHaveBeenCalledWith(404);

        vi.mocked(db.universityStaff.findUnique).mockResolvedValueOnce(makeStaffRow() as never);
        const okRes = mockRes();
        await getResearcherByIdController({ params: { id: "42" } }, okRes);
        expect(okRes.status).toHaveBeenCalledWith(200);
        expect(okRes.json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: true,
                data: expect.objectContaining({ id: 42, name: "Ahmed Abdel Meguid" }),
            }),
        );
    });

    it("creates, updates, and deletes staff via /api/researchers", async () => {
        vi.mocked(db.university.upsert).mockResolvedValue({ id: 5, name: "Cairo" } as never);
        vi.mocked(db.universityStaff.create).mockResolvedValue(
            makeStaffRow({ id: 100, name: "Ziad Tarek" }) as never,
        );

        const createRes = mockRes();
        await createResearcherController(
            {
                body: {
                    firstName: "Ziad",
                    lastName: "Tarek",
                    institutionName: "Cairo",
                    mainTopic: "Robotics",
                },
            },
            createRes,
        );
        expect(createRes.status).toHaveBeenCalledWith(201);
        expect(db.universityStaff.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    name: "Ziad Tarek",
                    universityId: 5,
                    researchInterests: ["Robotics"],
                }),
            }),
        );

        vi.mocked(db.universityStaff.findUnique).mockResolvedValueOnce(
            makeStaffRow({ id: 100, name: "Ziad Tarek" }) as never,
        );
        vi.mocked(db.universityStaff.update).mockResolvedValueOnce(
            makeStaffRow({ id: 100, name: "Ziad Tarek", researchInterests: ["Photonics"] }) as never,
        );
        const updateRes = mockRes();
        await updateResearcherController(
            { params: { id: "100" }, body: { mainTopic: "Photonics" } },
            updateRes,
        );
        expect(updateRes.status).toHaveBeenCalledWith(200);

        vi.mocked(db.universityStaff.findUnique).mockResolvedValueOnce(
            makeStaffRow({ id: 100 }) as never,
        );
        const delRes = mockRes();
        await deleteResearcherController({ params: { id: "100" } }, delRes);
        expect(delRes.status).toHaveBeenCalledWith(200);
        expect(db.universityStaff.delete).toHaveBeenCalledWith({ where: { id: 100 } });
    });
});
