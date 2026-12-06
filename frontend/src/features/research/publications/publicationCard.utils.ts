import { LICENSE_LABELS } from "./publication.constants";
import type { LicenseType, Publication } from "./publication.type";
import {
  daysToWeeks,
  editorialStat,
  formatCost,
  formatNumber,
  hasText,
  latestMetric,
  primaryPricing,
  toNumber,
} from "./publication.utils";

export type PublicationCardMetricKey =
  | "impactFactor"
  | "citescore"
  | "articleFee"
  | "license"
  | "firstDecision"
  | "acceptanceRate";

export interface PublicationCardMetric {
  key: PublicationCardMetricKey;
  label: string;
  value: string;
}

/**
 * Priority order (most important first).
 * When an odd number of metrics exist, the lowest-priority existing metric is hidden
 * so the 2-column card grid always shows 0, 2, 4, or 6 tiles.
 */
export const PUBLICATION_CARD_METRIC_PRIORITY: readonly PublicationCardMetricKey[] =
  [
    "impactFactor",
    "citescore",
    "acceptanceRate",
    "firstDecision",
    "articleFee",
    "license",
  ];

const PRIORITY_RANK: Record<PublicationCardMetricKey, number> = {
  impactFactor: 0,
  citescore: 1,
  acceptanceRate: 2,
  firstDecision: 3,
  articleFee: 4,
  license: 5,
};

/**
 * Enforces an even visible metric count (0, 2, 4, or 6) while preserving display order.
 * If the count is odd, drops the single lowest-priority metric.
 */
export function selectEvenPublicationMetrics(
  presentMetrics: readonly PublicationCardMetric[],
): PublicationCardMetric[] {
  if (presentMetrics.length % 2 === 0) {
    return [...presentMetrics];
  }

  let lowestPriorityIndex = 0;
  let lowestPriorityRank = -1;

  for (let i = 0; i < presentMetrics.length; i++) {
    const rank = PRIORITY_RANK[presentMetrics[i].key];
    if (rank > lowestPriorityRank) {
      lowestPriorityRank = rank;
      lowestPriorityIndex = i;
    }
  }

  return presentMetrics.filter((_, index) => index !== lowestPriorityIndex);
}

/**
 * Computes the visible metric tiles for a PublicationCard in their canonical display order.
 * - Omits missing metrics (null, undefined, empty/whitespace, NaN, placeholder strings).
 * - Treats numeric 0 and "0" as real values.
 * - Guarantees 0, 2, 4, or 6 visible tiles.
 */
export function getVisiblePublicationCardMetrics(
  publication: Publication,
): PublicationCardMetric[] {
  const metric = latestMetric(publication);
  const editorial = editorialStat(publication);
  const pricing = primaryPricing(publication);

  const present: PublicationCardMetric[] = [];

  const impactFactor = toNumber(metric?.impactFactor);
  if (impactFactor !== null) {
    present.push({
      key: "impactFactor",
      label: "Impact factor",
      value: formatNumber(impactFactor),
    });
  }

  const citescore = toNumber(metric?.citescore);
  if (citescore !== null) {
    present.push({
      key: "citescore",
      label: "CiteScore",
      value: formatNumber(citescore),
    });
  }

  if (
    pricing !== null &&
    toNumber(pricing.cost) !== null &&
    hasText(pricing.currency)
  ) {
    const formattedCost = formatCost(pricing);
    if (hasText(formattedCost)) {
      present.push({
        key: "articleFee",
        label: "Article fee",
        value: formattedCost,
      });
    }
  }

  if (hasText(publication.licenseType)) {
    const trimmedLicense = publication.licenseType.trim();
    const mappedLicense =
      LICENSE_LABELS[trimmedLicense as LicenseType] ?? trimmedLicense;
    if (hasText(mappedLicense)) {
      present.push({
        key: "license",
        label: "License",
        value: mappedLicense,
      });
    }
  }

  const firstDecisionWeeks = daysToWeeks(
    editorial?.submissionToFirstDecision ?? null,
  );
  if (firstDecisionWeeks !== null) {
    present.push({
      key: "firstDecision",
      label: "First decision",
      value: formatNumber(firstDecisionWeeks, " wks"),
    });
  }

  const acceptanceRate = toNumber(editorial?.acceptanceRate);
  if (acceptanceRate !== null) {
    present.push({
      key: "acceptanceRate",
      label: "Acceptance rate",
      value: formatNumber(acceptanceRate, "%"),
    });
  }

  return selectEvenPublicationMetrics(present);
}

export type AccessModelIconKind = "unlock" | "lock";

export interface AccessModelIconInfo {
  kind: AccessModelIconKind;
  label: string;
}

const ACCESS_MODEL_ICON_MAP: ReadonlyMap<string, AccessModelIconInfo> = new Map(
  [
    ["diamond open access", { kind: "unlock", label: "Open access" }],
    ["full open access", { kind: "unlock", label: "Open access" }],
    ["golden open access", { kind: "unlock", label: "Open access" }],
    [
      "subscriber based access",
      { kind: "lock", label: "Subscription required" },
    ],
  ],
);

/**
 * Maps an exact access-model value (enum underscore form or display text, any case)
 * to its lock/unlock icon metadata. Returns null for Hybrid, missing, or unknown values.
 * Never infers access from other fields.
 */
export function getAccessModelIcon(
  openAccessType: string | null | undefined,
): AccessModelIconInfo | null {
  if (typeof openAccessType !== "string") return null;
  const normalized = openAccessType
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ");
  if (!normalized) return null;
  return ACCESS_MODEL_ICON_MAP.get(normalized) ?? null;
}
