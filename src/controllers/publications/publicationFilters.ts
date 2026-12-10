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
        publicationTypes: [...new Set(groups.map(group => group.publicationType))].sort(),
        accessModels: [...new Set(groups.map(group => group.openAccessType))].sort(),
        publishers: [...new Set(groups.map(group => group.publisher))].sort(),
        quartiles,
        impactFactor,
        citescore,
    };
}

export type PublicationFacets = Awaited<ReturnType<typeof getPublicationFacets>>;

export const PUBLICATION_FACETS_CACHE_TTL_MS = 120_000;

interface CachedFacetsEntry {
    data: PublicationFacets;
    expiresAt: number;
}

let facetsCache: CachedFacetsEntry | null = null;
let facetsPending: Promise<CachedFacetsEntry> | null = null;

export function invalidatePublicationFacetsCache(): void {
    facetsCache = null;
}

export async function getPublicationFacetsWithCache(
    ttlMs = PUBLICATION_FACETS_CACHE_TTL_MS,
): Promise<{ data: PublicationFacets; cache: "HIT" | "MISS"; maxAgeSeconds: number }> {
    const now = Date.now();
    if (facetsCache && facetsCache.expiresAt > now) {
        const maxAgeSeconds = Math.max(0, Math.floor((facetsCache.expiresAt - now) / 1000));
        return { data: facetsCache.data, cache: "HIT", maxAgeSeconds };
    }

    if (!facetsPending) {
        facetsPending = getPublicationFacets()
            .then(data => {
                const entry: CachedFacetsEntry = {
                    data,
                    expiresAt: Date.now() + ttlMs,
                };
                facetsCache = entry;
                return entry;
            })
            .finally(() => {
                facetsPending = null;
            });
    }

    const entry = await facetsPending;
    const maxAgeSeconds = Math.max(0, Math.floor((entry.expiresAt - Date.now()) / 1000));
    return { data: entry.data, cache: "MISS", maxAgeSeconds };
}
