import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    buildLatestMetricsFilterQuery,
    buildMetricFacetSummary,
    compareDecimalStrings,
    formatPublicationFilterError,
    getPublicationFacetsWithCache,
    invalidatePublicationFacetsCache,
    METRIC_FACET_STEP,
    publicationFilterSchema,
    publicationFilterWhere,
    publicationSearchWhere,
    type MetricFacetSummary,
} from "./publicationFilters.js";
import { db } from "../../db/db_config.js";

function assertSummaryInvariants(summary: MetricFacetSummary, totalPublications: number) {
    expect(summary.count + summary.missingCount).toBe(totalPublications);
    expect(summary.step).toBe(METRIC_FACET_STEP);

    if (summary.count === 0) {
        expect(summary.min).toBeNull();
        expect(summary.max).toBeNull();
        expect(summary.p98).toBeNull();
        expect(summary.cap).toBeNull();
        expect(summary.bins).toEqual([]);
        return;
    }

    expect(summary.bins.length).toBeGreaterThanOrEqual(2);
    expect(summary.bins[0]!.from).toBe(0);
    expect(summary.bins[summary.bins.length - 1]!.to).toBeNull();
    expect(summary.bins[summary.bins.length - 1]!.from).toBe(summary.cap);

    let totalBinCount = 0;
    for (let i = 0; i < summary.bins.length; i++) {
        const bin = summary.bins[i]!;
        totalBinCount += bin.count;
        if (i > 0) {
            expect(bin.from).toBe(summary.bins[i - 1]!.to);
        }
        if (bin.to !== null) {
            expect(bin.to).toBeGreaterThan(bin.from);
            // No IEEE 754 drift artifacts like 0.30000000000000004
            expect(String(bin.to)).not.toMatch(/000000|999999/);
        }
        expect(String(bin.from)).not.toMatch(/000000|999999/);
    }
    expect(totalBinCount).toBe(summary.count);
}

describe("compareDecimalStrings", () => {
    it("compares exact decimal strings without floating-point drift", () => {
        expect(compareDecimalStrings("0", "0.0")).toBe(0);
        expect(compareDecimalStrings("8.9", "8.90")).toBe(0);
        expect(compareDecimalStrings("0.1", "0.2")).toBe(-1);
        expect(compareDecimalStrings("10.0", "2.0")).toBe(1);
        expect(compareDecimalStrings("8.9", "8.8999")).toBe(1);
        expect(compareDecimalStrings("007.5", "7.500")).toBe(0);
    });
});

describe("publicationFilterSchema validation", () => {
    const metricParams = [
        "impactFactorMin",
        "impactFactorMax",
        "citescoreMin",
        "citescoreMax",
    ] as const;

    it.each([
        ["0"],
        ["0.0"],
        ["0.1"],
        ["0.2"],
        ["2.9"],
        ["8.9"],
        ["15"],
        ["24.7"],
        ["100.1234"],
        ["999999.9999"],
    ])("accepts valid non-negative decimal %s for every metric parameter", (validVal) => {
        for (const param of metricParams) {
            const result = publicationFilterSchema.safeParse({ [param]: validVal });
            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data[param]).toBe(validVal);
            }
        }
    });

    it("accepts min equal to max (single-value range) and equivalent decimal forms", () => {
        expect(
            publicationFilterSchema.safeParse({
                impactFactorMin: "8.9",
                impactFactorMax: "8.9",
                citescoreMin: "0",
                citescoreMax: "0.0",
            }).success,
        ).toBe(true);
    });

    it("ignores unrelated unknown parameters just like before", () => {
        const result = publicationFilterSchema.safeParse({
            impactFactorMin: "2.5",
            unknownFoo: "bar",
            extraParam: "123",
        });
        expect(result.success).toBe(true);
    });

    const invalidCases: Array<[string, unknown]> = [
        ["negative integer", "-1"],
        ["negative decimal", "-0.1"],
        ["empty string", ""],
        ["whitespace only", "   "],
        ["leading whitespace", " 5"],
        ["trailing whitespace", "5 "],
        ["inner whitespace", "1 2"],
        ["comma decimal", "1,5"],
        ["lowercase exponent", "1e5"],
        ["uppercase exponent", "1E2"],
        ["NaN", "NaN"],
        ["Infinity", "Infinity"],
        ["-Infinity", "-Infinity"],
        ["plus sign", "+5"],
        ["leading dot", ".5"],
        ["trailing dot", "5."],
        ["multiple dots", "1.2.3"],
        ["alphabetic", "abc"],
        ["SQL injection", "1; DROP TABLE publications;--"],
        ["absurdly long", "1".repeat(25)],
        ["huge number", "1000000"],
        ["above Decimal(10,4) max", "999999.99991"],
        ["repeated param array", ["1", "2"]],
    ];

    it.each(invalidCases)("rejects %s (%j) with message naming the parameter", (_label, badVal) => {
        for (const param of metricParams) {
            const result = publicationFilterSchema.safeParse({ [param]: badVal });
            expect(result.success).toBe(false);
            if (!result.success) {
                const msg = formatPublicationFilterError(result.error);
                expect(msg).toContain(param);
                expect(msg).not.toMatch(/SELECT|FROM|Prisma|stack/i);
            }
        }
    });

    it("rejects min greater than max for impactFactor and citescore", () => {
        const ifRes = publicationFilterSchema.safeParse({
            impactFactorMin: "8.91",
            impactFactorMax: "8.9",
        });
        expect(ifRes.success).toBe(false);
        if (!ifRes.success) {
            const msg = formatPublicationFilterError(ifRes.error);
            expect(msg).toContain("impactFactorMin");
            expect(msg).toContain("impactFactorMax");
        }

        const csRes = publicationFilterSchema.safeParse({
            citescoreMin: "20",
            citescoreMax: "10.5",
        });
        expect(csRes.success).toBe(false);
        if (!csRes.success) {
            const msg = formatPublicationFilterError(csRes.error);
            expect(msg).toContain("citescoreMin");
            expect(msg).toContain("citescoreMax");
        }
    });

    it("preserves existing error message for non-metric filter failures", () => {
        const res = publicationFilterSchema.safeParse({ quartiles: "Q9" });
        expect(res.success).toBe(false);
        if (!res.success) {
            expect(formatPublicationFilterError(res.error)).toBe("Invalid publication filters");
        }
    });
});

describe("publicationSearchWhere", () => {
    it("keeps the legacy combined string search across all publication text fields", () => {
        const where = publicationSearchWhere(" IEEE ");
        expect(where).toEqual({
            OR: expect.arrayContaining([
                { title: { contains: "IEEE", mode: "insensitive" } },
                { acronym: { contains: "IEEE", mode: "insensitive" } },
                { URL: { contains: "IEEE", mode: "insensitive" } },
                { imprint: { contains: "IEEE", mode: "insensitive" } },
                { specificFocusScope: { contains: "IEEE", mode: "insensitive" } },
                { journalScope: { contains: "IEEE", mode: "insensitive" } },
                { issn: { contains: "IEEE", mode: "insensitive" } },
                { eissn: { contains: "IEEE", mode: "insensitive" } },
                { issnCdrom: { contains: "IEEE", mode: "insensitive" } },
            ]),
        });
        expect(publicationSearchWhere("   ")).toBeNull();
    });

    it("searches ISSNs across issn, eissn and issnCdrom after normalizing hyphens", () => {
        expect(publicationSearchWhere({ issn: " 2041-172x " })).toEqual({
            OR: [
                { issn: { contains: "2041172X", mode: "insensitive" } },
                { eissn: { contains: "2041172X", mode: "insensitive" } },
                { issnCdrom: { contains: "2041172X", mode: "insensitive" } },
            ],
        });
    });

    it("searches title and scope together without leaking into acronym or URL", () => {
        expect(publicationSearchWhere({ titleScope: " energy storage " })).toEqual({
            OR: [
                { title: { contains: "energy storage", mode: "insensitive" } },
                { specificFocusScope: { contains: "energy storage", mode: "insensitive" } },
                { journalScope: { contains: "energy storage", mode: "insensitive" } },
            ],
        });
    });

    it("searches acronym on its own field", () => {
        expect(publicationSearchWhere({ acronym: " JAIR " })).toEqual({
            acronym: { contains: "JAIR", mode: "insensitive" },
        });
    });

    it("combines every populated field with AND and ignores blanks", () => {
        const where = publicationSearchWhere({
            issn: "1076-9757",
            titleScope: "  artificial intelligence  ",
            acronym: "  ",
        });
        expect(where).toEqual({
            AND: [
                {
                    OR: [
                        { issn: { contains: "10769757", mode: "insensitive" } },
                        { eissn: { contains: "10769757", mode: "insensitive" } },
                        { issnCdrom: { contains: "10769757", mode: "insensitive" } },
                    ],
                },
                {
                    OR: [
                        { title: { contains: "artificial intelligence", mode: "insensitive" } },
                        { specificFocusScope: { contains: "artificial intelligence", mode: "insensitive" } },
                        { journalScope: { contains: "artificial intelligence", mode: "insensitive" } },
                    ],
                },
            ],
        });
        expect(publicationSearchWhere({ issn: " ", titleScope: "", acronym: "  " })).toBeNull();
    });
});

describe("buildLatestMetricsFilterQuery & publicationFilterWhere", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("returns null when no quartile or metric filters are supplied", () => {
        expect(buildLatestMetricsFilterQuery({})).toBeNull();
    });

    it("builds parameterized SQL for single bounds, pairs, and combined quartile + metrics", () => {
        const q1 = buildLatestMetricsFilterQuery({ impactFactorMin: "8.9" });
        expect(q1).not.toBeNull();
        expect(q1!.strings.join("?")).toContain(`SELECT DISTINCT ON ("publicationId")`);
        expect(q1!.strings.join("?")).toContain(`"impactFactor" >= CAST(? AS numeric)`);
        expect(q1!.values).toEqual(["8.9"]);
        expect(q1!.strings.join("")).not.toContain("8.9");

        const q2 = buildLatestMetricsFilterQuery({
            quartiles: ["Q1", "Q2"],
            impactFactorMin: "2.5",
            impactFactorMax: "10.0",
            citescoreMin: "5.0",
            citescoreMax: "25.5",
        });
        expect(q2).not.toBeNull();
        const sqlText = q2!.strings.join("?");
        expect(sqlText).toContain(`quartile::text IN (?,?)`);
        expect(sqlText).toContain(`"impactFactor" >= CAST(? AS numeric)`);
        expect(sqlText).toContain(`"impactFactor" <= CAST(? AS numeric)`);
        expect(sqlText).toContain(`citescore >= CAST(? AS numeric)`);
        expect(sqlText).toContain(`citescore <= CAST(? AS numeric)`);
        expect(q2!.values).toEqual(["Q1", "Q2", "2.5", "10.0", "5.0", "25.5"]);
        // Verify no user values are interpolated directly into SQL text
        for (const val of ["Q1", "Q2", "2.5", "10.0", "5.0", "25.5"]) {
            expect(q2!.strings.join("")).not.toContain(val);
        }
    });

    it("combines existing Prisma where filters with latestMetrics publication IDs", async () => {
        const queryRawSpy = vi
            .spyOn(db, "$queryRaw")
            .mockResolvedValue([{ publicationId: 20 }, { publicationId: 59 }] as never);

        const where = await publicationFilterWhere({
            categoryIds: [19],
            publicationTypes: ["Transaction"],
            accessModels: ["Hybrid"],
            publishers: ["IEEE"],
            quartiles: ["Q1"],
            impactFactorMin: "5.0",
            citescoreMax: "30.0",
        });

        expect(queryRawSpy).toHaveBeenCalledTimes(1);
        expect(where).toEqual({
            subCategoryId: { in: [19] },
            publicationType: { in: ["Transaction"] },
            openAccessType: { in: ["Hybrid"] },
            publisher: { in: ["IEEE"] },
            id: { in: [20, 59] },
        });
    });

    it("does not query latestMetrics when only non-metric filters are provided", async () => {
        const queryRawSpy = vi.spyOn(db, "$queryRaw").mockResolvedValue([] as never);

        const where = await publicationFilterWhere({
            publishers: ["IEEE"],
        });

        expect(queryRawSpy).not.toHaveBeenCalled();
        expect(where).toEqual({ publisher: { in: ["IEEE"] } });
    });
});

describe("buildMetricFacetSummary", () => {
    it("handles empty values cleanly", () => {
        const summary = buildMetricFacetSummary([], 262);
        expect(summary).toEqual({
            count: 0,
            missingCount: 262,
            min: null,
            max: null,
            p98: null,
            step: 0.1,
            cap: null,
            bins: [],
        });
        assertSummaryInvariants(summary, 262);
    });

    it("handles a single value", () => {
        const summary = buildMetricFacetSummary([4.5], 5);
        expect(summary.count).toBe(1);
        expect(summary.missingCount).toBe(4);
        expect(summary.min).toBe(4.5);
        expect(summary.max).toBe(4.5);
        expect(summary.p98).toBe(4.5);
        assertSummaryInvariants(summary, 5);
    });

    it("handles all identical positive values", () => {
        const summary = buildMetricFacetSummary([5, 5, 5, 5], 6);
        expect(summary.count).toBe(4);
        expect(summary.missingCount).toBe(2);
        expect(summary.min).toBe(5);
        expect(summary.max).toBe(5);
        expect(summary.p98).toBe(5);
        assertSummaryInvariants(summary, 6);
    });

    it("handles all zero values", () => {
        const summary = buildMetricFacetSummary([0, 0, 0], 3);
        expect(summary.count).toBe(3);
        expect(summary.missingCount).toBe(0);
        expect(summary.min).toBe(0);
        expect(summary.max).toBe(0);
        expect(summary.cap).toBe(0.1);
        expect(summary.bins).toEqual([
            { from: 0, to: 0.1, count: 3 },
            { from: 0.1, to: null, count: 0 },
        ]);
        assertSummaryInvariants(summary, 3);
    });

    it("handles a very narrow range (< 1) without floating-point noise", () => {
        const summary = buildMetricFacetSummary([0.05, 0.1, 0.2, 0.3, 0.7], 5);
        expect(summary.min).toBe(0.05);
        expect(summary.max).toBe(0.7);
        expect(summary.cap).toBe(0.7);
        // 0.3 must land in [0.3, 0.4), NOT [0.2, 0.3)
        const bin03 = summary.bins.find(b => b.from === 0.3);
        expect(bin03?.count).toBe(1);
        // 0.7 equals cap so it lands in the open-ended bin [0.7, null)
        expect(summary.bins[summary.bins.length - 1]).toEqual({ from: 0.7, to: null, count: 1 });
        assertSummaryInvariants(summary, 5);
    });

    it("handles an extreme outlier without stretching regular bins", () => {
        const vals = Array.from({ length: 100 }, (_, i) => (i + 1) * 0.1); // 0.1..10.0
        vals.push(1000);
        const summary = buildMetricFacetSummary(vals, 101);
        expect(summary.max).toBe(1000);
        expect(summary.cap!).toBeLessThanOrEqual(15);
        expect(summary.bins[summary.bins.length - 1]!.count).toBeGreaterThanOrEqual(1);
        assertSummaryInvariants(summary, 101);
    });

    it("places values exactly on a bin edge into the upper half-open bin and exact cap into cap+", () => {
        const vals = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
        const summary = buildMetricFacetSummary(vals, vals.length);
        assertSummaryInvariants(summary, vals.length);
        const capBin = summary.bins[summary.bins.length - 1]!;
        const atOrAboveCap = vals.filter(v => v >= summary.cap!).length;
        expect(capBin.count).toBe(atOrAboveCap);
    });

    it("reproduces the handoff acceptance histograms for Impact Factor and CiteScore", () => {
        // Synthetic dataset matching the exact bin counts & P98/min/max of the 262-publication DB
        const ifBinCounts = [3, 23, 34, 31, 31, 27, 11, 10, 10, 7, 6, 4, 2, 2, 1];
        const ifValues: number[] = [];
        ifBinCounts.forEach((cnt, idx) => {
            for (let i = 0; i < cnt; i++) {
                ifValues.push(Number((idx + (i === 0 && idx === 0 ? 0.2 : 0.5)).toFixed(1)));
            }
        });
        ifValues.push(16.4, 17.2, 18.6, 19.2, 25.9, 46.7);

        const ifSummary = buildMetricFacetSummary(ifValues, 262);
        expect(ifSummary.count).toBe(208);
        expect(ifSummary.missingCount).toBe(54);
        expect(ifSummary.min).toBe(0.2);
        expect(ifSummary.max).toBe(46.7);
        expect(ifSummary.cap).toBe(15);
        expect(ifSummary.bins.map(b => b.count)).toEqual([...ifBinCounts, 6]);
        assertSummaryInvariants(ifSummary, 262);

        const csBinCounts = [5, 22, 35, 30, 36, 26, 18, 10, 9, 3, 6, 3, 3, 1, 1];
        const csValues: number[] = [];
        csBinCounts.forEach((cnt, idx) => {
            for (let i = 0; i < cnt; i++) {
                csValues.push(Number((idx * 2 + (idx === 0 && i === 0 ? 0 : 1)).toFixed(1)));
            }
        });
        csValues.push(33.6, 35, 43.2, 71.1, 86.2);

        const csSummary = buildMetricFacetSummary(csValues, 262);
        expect(csSummary.count).toBe(213);
        expect(csSummary.missingCount).toBe(49);
        expect(csSummary.min).toBe(0);
        expect(csSummary.max).toBe(86.2);
        expect(csSummary.cap).toBe(30);
        expect(csSummary.bins.map(b => b.count)).toEqual([...csBinCounts, 5]);
        assertSummaryInvariants(csSummary, 262);
    });
});

describe("getPublicationFacetsWithCache", () => {
    beforeEach(() => {
        invalidatePublicationFacetsCache();
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        invalidatePublicationFacetsCache();
    });

    it("returns MISS on first call, HIT within TTL, MISS after TTL expiry, and MISS after invalidation", async () => {
        const subCatSpy = vi.spyOn(db.publicationSubCategory, "findMany").mockResolvedValue([] as never);
        vi.spyOn(
            db.academicPublication as unknown as { groupBy: (...args: unknown[]) => Promise<unknown[]> },
            "groupBy",
        ).mockResolvedValue([]);
        vi.spyOn(db.academicPublication, "count").mockResolvedValue(2 as never);
        vi.spyOn(db, "$queryRaw").mockResolvedValue([
            { quartile: "Q1", impactFactor: "5.2", citescore: "10.4" },
            { quartile: "Q2", impactFactor: null, citescore: "0" },
        ] as never);

        const first = await getPublicationFacetsWithCache(10_000);
        expect(first.cache).toBe("MISS");
        expect(first.data.quartiles).toEqual(["Q1", "Q2"]);
        expect(first.data.impactFactor.count).toBe(1);
        expect(first.data.impactFactor.missingCount).toBe(1);
        expect(first.data.citescore.count).toBe(2);
        expect(subCatSpy).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(5_000);
        const second = await getPublicationFacetsWithCache(10_000);
        expect(second.cache).toBe("HIT");
        expect(subCatSpy).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(6_000);
        const third = await getPublicationFacetsWithCache(10_000);
        expect(third.cache).toBe("MISS");
        expect(subCatSpy).toHaveBeenCalledTimes(2);

        invalidatePublicationFacetsCache();
        const fourth = await getPublicationFacetsWithCache(10_000);
        expect(fourth.cache).toBe("MISS");
        expect(subCatSpy).toHaveBeenCalledTimes(3);
    });

    it("filters out null values from publicationTypes, accessModels, and publishers facets", async () => {
        vi.spyOn(db.publicationSubCategory, "findMany").mockResolvedValue([] as never);
        vi.spyOn(
            db.academicPublication as unknown as { groupBy: (...args: unknown[]) => Promise<unknown[]> },
            "groupBy",
        ).mockResolvedValue([
            { publicationType: "Journal", openAccessType: "Full_Open_Access", publisher: "APS" },
            { publicationType: null, openAccessType: null, publisher: null },
            { publicationType: "Journal", openAccessType: null, publisher: "Frontrier" },
        ]);
        vi.spyOn(db.academicPublication, "count").mockResolvedValue(3 as never);
        vi.spyOn(db, "$queryRaw").mockResolvedValue([] as never);

        const result = await getPublicationFacetsWithCache(10_000);
        expect(result.data.publicationTypes).toEqual(["Journal"]);
        expect(result.data.accessModels).toEqual(["Full_Open_Access"]);
        expect(result.data.publishers).toEqual(["APS", "Frontrier"]);
    });

    it("narrows publication facets with active filters and keeps each facet's own selection available", async () => {
        const subCategoryFind = vi.spyOn(db.publicationSubCategory, "findMany").mockResolvedValue([
            { id: 5, name: "Artificial Intelligence", domainId: 1, domain: { id: 1, name: "Computer Science" } },
        ] as never);
        const groupBy = vi.spyOn(
            db.academicPublication as unknown as { groupBy: (...args: any[]) => Promise<unknown[]> },
            "groupBy",
        ).mockImplementation(async (args) => {
            if (args.by?.[0] === "publicationType") {
                return [{ publicationType: "Journal" }, { publicationType: null }];
            }
            if (args.by?.[0] === "openAccessType") {
                return [{ openAccessType: "Hybrid" }, { openAccessType: null }];
            }
            return [{ publisher: "IEEE" }, { publisher: null }];
        });
        const findMany = vi.spyOn(db.academicPublication, "findMany")
            .mockResolvedValueOnce([
                { id: 1, yearlyMetrics: [{ quartile: "Q1", impactFactor: "5.2", citescore: "10" }] },
                { id: 2, yearlyMetrics: [] },
            ] as never)
            .mockResolvedValueOnce([
                { id: 1, yearlyMetrics: [{ quartile: "Q1", impactFactor: "5.2", citescore: "10" }] },
                { id: 2, yearlyMetrics: [{ quartile: "Q1", impactFactor: null, citescore: "0" }] },
            ] as never)
            .mockResolvedValueOnce([
                { id: 1, yearlyMetrics: [{ quartile: "Q1", impactFactor: "5.2", citescore: "10" }] },
                { id: 2, yearlyMetrics: [{ quartile: "Q1", impactFactor: null, citescore: "0" }] },
            ] as never);
        vi.spyOn(db, "$queryRaw").mockResolvedValue([] as never);

        const result = await getPublicationFacetsWithCache(10_000, {
            filters: { publicationTypes: ["Journal"] },
        });

        expect(result.cache).toBe("MISS");
        expect(result.data.subjects).toHaveLength(1);
        expect(result.data.publicationTypes).toEqual(["Journal"]);
        expect(result.data.accessModels).toEqual(["Hybrid"]);
        expect(result.data.publishers).toEqual(["IEEE"]);
        expect(result.data.quartiles).toEqual(["Q1"]);
        expect(result.data.impactFactor.count).toBe(1);
        expect(result.data.impactFactor.missingCount).toBe(1);
        expect(result.data.citescore.count).toBe(2);
        expect(result.data.citescore.missingCount).toBe(0);

        // Subject options apply the publication type filter,
        // while the publication type facet omits its own filter.
        const subjectArgs = subCategoryFind.mock.calls[0]![0] as {
            where: { publications: { some: Record<string, unknown> } };
        };
        expect(subjectArgs.where.publications.some).toMatchObject({
            publicationType: { in: ["Journal"] },
        });
        const typeCall = groupBy.mock.calls.find(([args]) => args.by?.[0] === "publicationType");
        expect(typeCall?.[0].where).toEqual({});
        const accessCall = groupBy.mock.calls.find(([args]) => args.by?.[0] === "openAccessType");
        expect(accessCall?.[0].where).toMatchObject({
            publicationType: { in: ["Journal"] },
        });
        expect(findMany.mock.calls[0]![0].where).toMatchObject({
            publicationType: { in: ["Journal"] },
        });

        // Filtered facet results are cached independently per filter set.
        const cached = await getPublicationFacetsWithCache(10_000, {
            filters: { publicationTypes: ["Journal"] },
        });
        expect(cached.cache).toBe("HIT");
        expect(subCategoryFind).toHaveBeenCalledTimes(1);
    });

    it("narrows facets with structured publication search fields and caches per field set", async () => {
        vi.spyOn(db.publicationSubCategory, "findMany").mockResolvedValue([] as never);
        const groupBy = vi.spyOn(
            db.academicPublication as unknown as { groupBy: (...args: any[]) => Promise<unknown[]> },
            "groupBy",
        ).mockResolvedValue([]);
        const findMany = vi.spyOn(db.academicPublication, "findMany").mockResolvedValue([] as never);
        vi.spyOn(db, "$queryRaw").mockResolvedValue([] as never);

        const first = await getPublicationFacetsWithCache(10_000, {
            issn: "1076-9757",
            titleScope: "artificial intelligence",
            acronym: "JAIR",
        });
        expect(first.cache).toBe("MISS");
        expect(JSON.stringify(groupBy.mock.calls[0]![0].where)).toContain("10769757");
        expect(JSON.stringify(groupBy.mock.calls[0]![0].where)).toContain("artificial intelligence");
        expect(JSON.stringify(groupBy.mock.calls[0]![0].where)).toContain("JAIR");
        expect(findMany).toHaveBeenCalled();

        const cached = await getPublicationFacetsWithCache(10_000, {
            issn: "1076-9757",
            titleScope: "artificial intelligence",
            acronym: "JAIR",
        });
        expect(cached.cache).toBe("HIT");

        const other = await getPublicationFacetsWithCache(10_000, {
            issn: "1076-9757",
            titleScope: "artificial intelligence",
            acronym: "OTHER",
        });
        expect(other.cache).toBe("MISS");
    });
});
