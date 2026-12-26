import { Prisma, PublicationAccessType, PublicationType, Publisher, Quartile } from "@prisma/client";
import { z } from "zod";
import { db } from "../../db/db_config.js";

const list = <T extends z.ZodType<unknown, string>>(item: T) =>
    z.string().transform(value => value.split(",")).pipe(z.array(item)).optional();

const DECIMAL_PATTERN = /^\d+(?:\.\d+)?$/;
const MAX_METRIC_LENGTH = 16;
const MAX_METRIC_VALUE = "999999.9999";
const METRIC_PARAM_NAMES = new Set([
    "impactFactorMin",
    "impactFactorMax",
    "citescoreMin",
    "citescoreMax",
]);

export function compareDecimalStrings(a: string, b: string): -1 | 0 | 1 {
    const [aIntRaw = "0", aFracRaw = ""] = a.split(".");
    const [bIntRaw = "0", bFracRaw = ""] = b.split(".");

    const aInt = aIntRaw.replace(/^0+(?=\d)/, "");
    const bInt = bIntRaw.replace(/^0+(?=\d)/, "");

    if (aInt.length !== bInt.length) {
        return aInt.length < bInt.length ? -1 : 1;
    }
    if (aInt !== bInt) {
        return aInt < bInt ? -1 : 1;
    }

    const maxFrac = Math.max(aFracRaw.length, bFracRaw.length);
    const aFrac = aFracRaw.padEnd(maxFrac, "0");
    const bFrac = bFracRaw.padEnd(maxFrac, "0");

    if (aFrac === bFrac) return 0;
    return aFrac < bFrac ? -1 : 1;
}

const metricBound = (paramName: string) =>
    z.string({
        error: `Invalid ${paramName}: must be a single non-negative decimal number`,
    })
        .refine(
            value => value.length > 0 && value.length <= MAX_METRIC_LENGTH && DECIMAL_PATTERN.test(value),
            { message: `Invalid ${paramName}: must be a non-negative decimal number` },
        )
        .refine(
            value => compareDecimalStrings(value, MAX_METRIC_VALUE) <= 0,
            { message: `Invalid ${paramName}: value exceeds maximum allowed (${MAX_METRIC_VALUE})` },
        )
        .optional();

export const publicationFilterSchema = z.object({
    categoryIds: list(z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().max(2147483647))),
    publicationTypes: list(z.enum(PublicationType)),
    accessModels: list(z.enum(PublicationAccessType)),
    publishers: list(z.enum(Publisher)),
    quartiles: list(z.enum(Quartile)),
    impactFactorMin: metricBound("impactFactorMin"),
    impactFactorMax: metricBound("impactFactorMax"),
    citescoreMin: metricBound("citescoreMin"),
    citescoreMax: metricBound("citescoreMax"),
}).superRefine((data, ctx) => {
    if (
        data.impactFactorMin !== undefined
        && data.impactFactorMax !== undefined
        && compareDecimalStrings(data.impactFactorMin, data.impactFactorMax) > 0
    ) {
        ctx.addIssue({
            code: "custom",
            path: ["impactFactorMin"],
            message: "impactFactorMin cannot be greater than impactFactorMax",
        });
    }
    if (
        data.citescoreMin !== undefined
        && data.citescoreMax !== undefined
        && compareDecimalStrings(data.citescoreMin, data.citescoreMax) > 0
    ) {
        ctx.addIssue({
            code: "custom",
            path: ["citescoreMin"],
            message: "citescoreMin cannot be greater than citescoreMax",
        });
    }
});

export type PublicationFilters = z.infer<typeof publicationFilterSchema>;

export interface PublicationSearchFields {
    search?: string;
    issn?: string;
    titleScope?: string;
    acronym?: string;
}

export interface PublicationFacetQuery extends PublicationSearchFields {
    filters?: PublicationFilters;
}

function normalizeIssnSearch(value: string): string {
    return value.replace(/[\s-]/g, "").toUpperCase();
}

export function publicationSearchWhere(
    search: string | PublicationSearchFields,
): Prisma.AcademicPublicationWhereInput | null {
    if (typeof search === "string") {
        const term = search.trim();
        if (!term) return null;
        return {
            OR: [
                { title: { contains: term, mode: "insensitive" as const } },
                { acronym: { contains: term, mode: "insensitive" as const } },
                { URL: { contains: term, mode: "insensitive" as const } },
                { imprint: { contains: term, mode: "insensitive" as const } },
                { specificFocusScope: { contains: term, mode: "insensitive" as const } },
                { journalScope: { contains: term, mode: "insensitive" as const } },
                { issn: { contains: term, mode: "insensitive" as const } },
                { eissn: { contains: term, mode: "insensitive" as const } },
                { issnCdrom: { contains: term, mode: "insensitive" as const } },
            ],
        };
    }

    const andConditions: Prisma.AcademicPublicationWhereInput[] = [];
    const mode = "insensitive" as const;

    const legacyTerm = search.search?.trim();
    if (legacyTerm) {
        andConditions.push({
            OR: [
                { title: { contains: legacyTerm, mode } },
                { acronym: { contains: legacyTerm, mode } },
                { URL: { contains: legacyTerm, mode } },
                { imprint: { contains: legacyTerm, mode } },
                { specificFocusScope: { contains: legacyTerm, mode } },
                { journalScope: { contains: legacyTerm, mode } },
                { issn: { contains: legacyTerm, mode } },
                { eissn: { contains: legacyTerm, mode } },
                { issnCdrom: { contains: legacyTerm, mode } },
            ],
        });
    }

    const rawIssn = search.issn?.trim();
    if (rawIssn) {
        // ISSNs are stored packed (8 chars) while users often type or paste
        // hyphenated forms such as "1076-9757"; normalize before matching.
        const issnTerm = normalizeIssnSearch(rawIssn) || rawIssn;
        andConditions.push({
            OR: [
                { issn: { contains: issnTerm, mode } },
                { eissn: { contains: issnTerm, mode } },
                { issnCdrom: { contains: issnTerm, mode } },
            ],
        });
    }

    const titleScopeTerm = search.titleScope?.trim();
    if (titleScopeTerm) {
        andConditions.push({
            OR: [
                { title: { contains: titleScopeTerm, mode } },
                { specificFocusScope: { contains: titleScopeTerm, mode } },
                { journalScope: { contains: titleScopeTerm, mode } },
            ],
        });
    }

    const acronymTerm = search.acronym?.trim();
    if (acronymTerm) {
        andConditions.push({
            acronym: { contains: acronymTerm, mode },
        });
    }

    if (andConditions.length === 0) return null;
    if (andConditions.length === 1) return andConditions[0];
    return { AND: andConditions };
}

export function formatPublicationFilterError(error: z.ZodError): string {
    const firstIssue = error.issues[0];
    const firstKey = firstIssue?.path[0];
    if (typeof firstKey === "string" && METRIC_PARAM_NAMES.has(firstKey) && firstIssue?.message) {
        return firstIssue.message;
    }
    return "Invalid publication filters";
}

export const publicationMetricOrder = [
    { metricYear: "desc" },
    { id: "desc" },
] satisfies Prisma.PublicationYearlyMetricOrderByWithRelationInput[];

const latestMetrics = Prisma.sql`
    SELECT DISTINCT ON ("publicationId")
        "publicationId",
        quartile,
        "impactFactor",
        citescore
    FROM "publicationYearlyMetrics"
    ORDER BY "publicationId", "metricYear" DESC, id DESC
`;

export function buildLatestMetricsFilterQuery({
    quartiles,
    impactFactorMin,
    impactFactorMax,
    citescoreMin,
    citescoreMax,
}: Pick<
    PublicationFilters,
    "quartiles" | "impactFactorMin" | "impactFactorMax" | "citescoreMin" | "citescoreMax"
>): Prisma.Sql | null {
    const conditions: Prisma.Sql[] = [];

    if (quartiles?.length) {
        conditions.push(Prisma.sql`quartile::text IN (${Prisma.join(quartiles)})`);
    }
    if (impactFactorMin !== undefined) {
        conditions.push(Prisma.sql`"impactFactor" >= CAST(${impactFactorMin} AS numeric)`);
    }
    if (impactFactorMax !== undefined) {
        conditions.push(Prisma.sql`"impactFactor" <= CAST(${impactFactorMax} AS numeric)`);
    }
    if (citescoreMin !== undefined) {
        conditions.push(Prisma.sql`citescore >= CAST(${citescoreMin} AS numeric)`);
    }
    if (citescoreMax !== undefined) {
        conditions.push(Prisma.sql`citescore <= CAST(${citescoreMax} AS numeric)`);
    }

    if (conditions.length === 0) {
        return null;
    }

    return Prisma.sql`
        SELECT "publicationId" FROM (${latestMetrics}) AS latest
        WHERE ${Prisma.join(conditions, " AND ")}
    `;
}

export async function publicationFilterWhere({
    categoryIds,
    publicationTypes,
    accessModels,
    publishers,
    quartiles,
    impactFactorMin,
    impactFactorMax,
    citescoreMin,
    citescoreMax,
}: PublicationFilters): Promise<Prisma.AcademicPublicationWhereInput> {
    const where: Prisma.AcademicPublicationWhereInput = {
        ...(categoryIds?.length && { subCategoryId: { in: categoryIds } }),
        ...(publicationTypes?.length && { publicationType: { in: publicationTypes } }),
        ...(accessModels?.length && { openAccessType: { in: accessModels } }),
        ...(publishers?.length && { publisher: { in: publishers } }),
    };

    const latestQuery = buildLatestMetricsFilterQuery({
        quartiles,
        impactFactorMin,
        impactFactorMax,
        citescoreMin,
        citescoreMax,
    });

    if (latestQuery) {
        const rows = await db.$queryRaw<{ publicationId: number }[]>(latestQuery);
        where.id = { in: rows.map(row => row.publicationId) };
    }

    return where;
}

export interface MetricFacetBin {
    from: number;
    to: number | null;
    count: number;
}

export interface MetricFacetSummary {
    count: number;
    missingCount: number;
    min: number | null;
    max: number | null;
    p98: number | null;
    step: number;
    cap: number | null;
    bins: MetricFacetBin[];
}

export const METRIC_FACET_STEP = 0.1;
const TARGET_REGULAR_BINS = 15;
const DECIMAL_SCALE = 10_000;
const NICE_MANTISSAS = [1, 2, 5] as const;

function roundClean(value: number): number {
    return Number(value.toFixed(4));
}

export function computeContinuousPercentile(sorted: number[], percentile: number): number {
    if (sorted.length === 1) return sorted[0]!;
    const pos = (sorted.length - 1) * percentile;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    if (lo === hi) return sorted[lo]!;
    return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

export function chooseNiceBinWidth(rawWidth: number, minWidth = METRIC_FACET_STEP): number {
    if (!Number.isFinite(rawWidth) || rawWidth <= minWidth) {
        return minWidth;
    }

    const baseExp = Math.floor(Math.log10(rawWidth));
    let best = minWidth;
    let bestDist = Infinity;

    for (let exp = baseExp - 1; exp <= baseExp + 1; exp++) {
        const factor = 10 ** exp;
        for (const mantissa of NICE_MANTISSAS) {
            const candidate = roundClean(mantissa * factor);
            if (candidate < minWidth) continue;
            const dist = Math.abs(Math.log(candidate / rawWidth));
            if (dist < bestDist - 1e-12 || (Math.abs(dist - bestDist) <= 1e-12 && candidate > best)) {
                best = candidate;
                bestDist = dist;
            }
        }
    }

    return best;
}

export function buildMetricFacetSummary(
    rawValues: Array<number | string | null | undefined>,
    totalPublications: number,
): MetricFacetSummary {
    const sorted = rawValues
        .map(v => (typeof v === "number" ? v : v !== null && v !== undefined ? Number(v) : NaN))
        .filter(v => Number.isFinite(v) && v >= 0)
        .sort((a, b) => a - b);

    const count = sorted.length;
    const missingCount = Math.max(0, totalPublications - count);

    if (count === 0) {
        return {
            count: 0,
            missingCount,
            min: null,
            max: null,
            p98: null,
            step: METRIC_FACET_STEP,
            cap: null,
            bins: [],
        };
    }

    const min = roundClean(sorted[0]!);
    const max = roundClean(sorted[count - 1]!);
    const p98Raw = computeContinuousPercentile(sorted, 0.98);
    const p98 = roundClean(p98Raw);

    let width: number;
    let numRegularBins: number;

    if (max === 0) {
        width = METRIC_FACET_STEP;
        numRegularBins = 1;
    } else {
        const anchor = p98Raw > 0 ? p98Raw : max;
        width = chooseNiceBinWidth(anchor / TARGET_REGULAR_BINS, METRIC_FACET_STEP);
        const widthScaled = Math.round(width * DECIMAL_SCALE);
        const maxScaled = Math.round(max * DECIMAL_SCALE);
        const maxBinsNeeded = Math.max(1, Math.ceil(maxScaled / widthScaled));
        numRegularBins = Math.min(TARGET_REGULAR_BINS, maxBinsNeeded);
    }

    const cap = roundClean(numRegularBins * width);
    const widthScaled = Math.round(width * DECIMAL_SCALE);
    const capScaled = Math.round(cap * DECIMAL_SCALE);

    const bins: MetricFacetBin[] = [];
    for (let i = 0; i < numRegularBins; i++) {
        bins.push({
            from: roundClean(i * width),
            to: roundClean((i + 1) * width),
            count: 0,
        });
    }
    bins.push({
        from: cap,
        to: null,
        count: 0,
    });

    for (const value of sorted) {
        const valueScaled = Math.round(value * DECIMAL_SCALE);
        if (valueScaled >= capScaled) {
            bins[numRegularBins]!.count++;
        } else {
            const idx = Math.min(numRegularBins - 1, Math.max(0, Math.floor(valueScaled / widthScaled)));
            bins[idx]!.count++;
        }
    }

    return {
        count,
        missingCount,
        min,
        max,
        p98,
        step: METRIC_FACET_STEP,
        cap,
        bins,
    };
}

export async function getPublicationFacets() {
    const [subjects, groups, totalPublications, latestRows] = await Promise.all([
        db.publicationSubCategory.findMany({
            where: { publications: { some: {} } },
            select: { id: true, name: true, domainId: true, domain: { select: { id: true, name: true } } },
            orderBy: [{ domain: { name: "asc" } }, { name: "asc" }, { id: "asc" }],
        }),
        db.academicPublication.groupBy({
            by: ["publicationType", "openAccessType", "publisher"],
        }),
        db.academicPublication.count(),
        db.$queryRaw<{ quartile: Quartile | null; impactFactor: string | null; citescore: string | null }[]>`
            SELECT
                quartile,
                "impactFactor"::text AS "impactFactor",
                citescore::text AS citescore
            FROM (${latestMetrics}) AS latest
        `,
    ]);

    const quartiles = [...new Set(
        latestRows
            .map(row => row.quartile)
            .filter((q): q is Quartile => q !== null),
    )].sort();

    const impactFactor = buildMetricFacetSummary(
        latestRows.map(row => row.impactFactor),
        totalPublications,
    );

    const citescore = buildMetricFacetSummary(
        latestRows.map(row => row.citescore),
        totalPublications,
    );

    return {
        subjects,
        publicationTypes: [
            ...new Set(
                groups
                    .map(group => group.publicationType)
                    .filter((v): v is PublicationType => v !== null),
            ),
        ].sort(),
        accessModels: [
            ...new Set(
                groups
                    .map(group => group.openAccessType)
                    .filter((v): v is PublicationAccessType => v !== null),
            ),
        ].sort(),
        publishers: [
            ...new Set(
                groups
                    .map(group => group.publisher)
                    .filter((v): v is Publisher => v !== null),
            ),
        ].sort(),
        quartiles,
        impactFactor,
        citescore,
    };
}

export type PublicationFacets = Awaited<ReturnType<typeof getPublicationFacets>>;

type PublicationFacetKey =
    | "subjects"
    | "publicationTypes"
    | "accessModels"
    | "publishers"
    | "quartiles"
    | "impactFactor"
    | "citescore";

function hasPublicationFacetFilters({
    filters = {},
    search = "",
    issn = "",
    titleScope = "",
    acronym = "",
}: PublicationFacetQuery): boolean {
    return Boolean(
        search.trim() ||
        issn.trim() ||
        titleScope.trim() ||
        acronym.trim() ||
        filters.categoryIds?.length ||
        filters.publicationTypes?.length ||
        filters.accessModels?.length ||
        filters.publishers?.length ||
        filters.quartiles?.length ||
        filters.impactFactorMin !== undefined ||
        filters.impactFactorMax !== undefined ||
        filters.citescoreMin !== undefined ||
        filters.citescoreMax !== undefined,
    );
}

function omitPublicationFacetFilters(
    filters: PublicationFilters,
    omit: PublicationFacetKey,
): PublicationFilters {
    const next: PublicationFilters = { ...filters };
    if (omit === "subjects") delete next.categoryIds;
    if (omit === "publicationTypes") delete next.publicationTypes;
    if (omit === "accessModels") delete next.accessModels;
    if (omit === "publishers") delete next.publishers;
    if (omit === "quartiles") delete next.quartiles;
    if (omit === "impactFactor") {
        delete next.impactFactorMin;
        delete next.impactFactorMax;
    }
    if (omit === "citescore") {
        delete next.citescoreMin;
        delete next.citescoreMax;
    }
    return next;
}

async function publicationFacetWhere(
    filters: PublicationFilters,
    search: PublicationSearchFields,
    omit: PublicationFacetKey,
): Promise<Prisma.AcademicPublicationWhereInput> {
    const where = await publicationFilterWhere(omitPublicationFacetFilters(filters, omit));
    const searchWhere = publicationSearchWhere(search);
    return { ...where, ...(searchWhere ?? {}) };
}

function metricText(value: { toString(): string } | string | null | undefined): string | null {
    return value === null || value === undefined ? null : String(value);
}

async function getLatestMetricRows(where: Prisma.AcademicPublicationWhereInput) {
    const rows = await db.academicPublication.findMany({
        where,
        select: {
            id: true,
            yearlyMetrics: {
                orderBy: publicationMetricOrder,
                take: 1,
                select: {
                    quartile: true,
                    impactFactor: true,
                    citescore: true,
                },
            },
        },
    });
    return rows.map(row => row.yearlyMetrics[0] ?? null);
}

async function getFilteredPublicationFacets({
    filters = {},
    search = "",
    issn = "",
    titleScope = "",
    acronym = "",
}: PublicationFacetQuery): Promise<PublicationFacets> {
    const searchFields: PublicationSearchFields = { search, issn, titleScope, acronym };
    const [
        subjectsWhere,
        publicationTypesWhere,
        accessModelsWhere,
        publishersWhere,
        quartilesWhere,
        impactFactorWhere,
        citescoreWhere,
    ] = await Promise.all([
        publicationFacetWhere(filters, searchFields, "subjects"),
        publicationFacetWhere(filters, searchFields, "publicationTypes"),
        publicationFacetWhere(filters, searchFields, "accessModels"),
        publicationFacetWhere(filters, searchFields, "publishers"),
        publicationFacetWhere(filters, searchFields, "quartiles"),
        publicationFacetWhere(filters, searchFields, "impactFactor"),
        publicationFacetWhere(filters, searchFields, "citescore"),
    ]);

    const [
        subjects,
        typeRows,
        accessRows,
        publisherRows,
        quartileMetrics,
        impactFactorMetrics,
        citescoreMetrics,
    ] = await Promise.all([
        db.publicationSubCategory.findMany({
            where: { publications: { some: subjectsWhere } },
            select: { id: true, name: true, domainId: true, domain: { select: { id: true, name: true } } },
            orderBy: [{ domain: { name: "asc" } }, { name: "asc" }, { id: "asc" }],
        }),
        db.academicPublication.groupBy({
            by: ["publicationType"],
            where: publicationTypesWhere,
        }),
        db.academicPublication.groupBy({
            by: ["openAccessType"],
            where: accessModelsWhere,
        }),
        db.academicPublication.groupBy({
            by: ["publisher"],
            where: publishersWhere,
        }),
        getLatestMetricRows(quartilesWhere),
        getLatestMetricRows(impactFactorWhere),
        getLatestMetricRows(citescoreWhere),
    ]);

    const quartiles = [...new Set(
        quartileMetrics
            .map(row => row?.quartile)
            .filter((q): q is Quartile => q !== null && q !== undefined),
    )].sort();

    const impactFactor = buildMetricFacetSummary(
        impactFactorMetrics.map(row => metricText(row?.impactFactor)),
        impactFactorMetrics.length,
    );
    const citescore = buildMetricFacetSummary(
        citescoreMetrics.map(row => metricText(row?.citescore)),
        citescoreMetrics.length,
    );

    return {
        subjects,
        publicationTypes: [
            ...new Set(
                typeRows
                    .map(row => row.publicationType)
                    .filter((v): v is PublicationType => v !== null),
            ),
        ].sort(),
        accessModels: [
            ...new Set(
                accessRows
                    .map(row => row.openAccessType)
                    .filter((v): v is PublicationAccessType => v !== null),
            ),
        ].sort(),
        publishers: [
            ...new Set(
                publisherRows
                    .map(row => row.publisher)
                    .filter((v): v is Publisher => v !== null),
            ),
        ].sort(),
        quartiles,
        impactFactor,
        citescore,
    };
}

export const PUBLICATION_FACETS_CACHE_TTL_MS = 120_000;

interface CachedFacetsEntry {
    data: PublicationFacets;
    expiresAt: number;
}

const facetsCache = new Map<string, CachedFacetsEntry>();
const facetsPending = new Map<string, Promise<CachedFacetsEntry>>();

function publicationFacetsCacheKey(input: PublicationFacetQuery = {}): string {
    const filters = input.filters ?? {};
    return JSON.stringify({
        search: (input.search ?? "").trim(),
        issn: normalizeIssnSearch((input.issn ?? "").trim()),
        titleScope: (input.titleScope ?? "").trim(),
        acronym: (input.acronym ?? "").trim(),
        categoryIds: [...(filters.categoryIds ?? [])].sort((a, b) => a - b),
        publicationTypes: [...(filters.publicationTypes ?? [])].sort(),
        accessModels: [...(filters.accessModels ?? [])].sort(),
        publishers: [...(filters.publishers ?? [])].sort(),
        quartiles: [...(filters.quartiles ?? [])].sort(),
        impactFactorMin: filters.impactFactorMin,
        impactFactorMax: filters.impactFactorMax,
        citescoreMin: filters.citescoreMin,
        citescoreMax: filters.citescoreMax,
    });
}

export function invalidatePublicationFacetsCache(): void {
    facetsCache.clear();
    facetsPending.clear();
}

export async function getPublicationFacetsWithCache(
    ttlMs = PUBLICATION_FACETS_CACHE_TTL_MS,
    input: PublicationFacetQuery = {},
): Promise<{ data: PublicationFacets; cache: "HIT" | "MISS"; maxAgeSeconds: number }> {
    const key = publicationFacetsCacheKey(input);
    const now = Date.now();
    const cached = facetsCache.get(key);
    if (cached && cached.expiresAt > now) {
        const maxAgeSeconds = Math.max(0, Math.floor((cached.expiresAt - now) / 1000));
        return { data: cached.data, cache: "HIT", maxAgeSeconds };
    }

    let pending = facetsPending.get(key);
    if (!pending) {
        pending = (hasPublicationFacetFilters(input)
            ? getFilteredPublicationFacets(input)
            : getPublicationFacets()
        )
            .then(data => {
                const entry: CachedFacetsEntry = {
                    data,
                    expiresAt: Date.now() + ttlMs,
                };
                facetsCache.set(key, entry);
                return entry;
            })
            .finally(() => {
                facetsPending.delete(key);
            });
        facetsPending.set(key, pending);
    }

    const entry = await pending;
    const maxAgeSeconds = Math.max(0, Math.floor((entry.expiresAt - Date.now()) / 1000));
    return { data: entry.data, cache: "MISS", maxAgeSeconds };
}
