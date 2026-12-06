import type { StaticImageData } from "next/image";
import acmLogo from "@/public/images/publications/acm.webp";
import acsLogo from "@/public/images/publications/acs.webp";
import apsLogo from "@/public/images/publications/aps.webp";
import elsevierLogo from "@/public/images/publications/elsevier.webp";
import frontiersLogo from "@/public/images/publications/frontiers.webp";
import ieeeLogo from "@/public/images/publications/ieee.webp";
import mdpiLogo from "@/public/images/publications/mdpi.webp";
import oxfordLogo from "@/public/images/publications/oxford.webp";
import royalSocietyLogo from "@/public/images/publications/royal-society.webp";
import sageLogo from "@/public/images/publications/sage.webp";
import springerLogo from "@/public/images/publications/springer.webp";
import taylorAndFrancisLogo from "@/public/images/publications/taylor-and-francis.webp";

export type PublisherLogoId =
  | "ieee"
  | "aps"
  | "royal-society"
  | "frontiers"
  | "acs"
  | "acm"
  | "taylor-and-francis"
  | "oxford"
  | "elsevier"
  | "springer"
  | "sage"
  | "mdpi";

export interface PublisherLogoAsset {
  id: PublisherLogoId;
  displayName: string;
  image: StaticImageData;
  width: number;
  height: number;
}

export const PUBLISHER_LOGOS: Record<PublisherLogoId, PublisherLogoAsset> = {
  ieee: {
    id: "ieee",
    displayName: "IEEE",
    image: ieeeLogo,
    width: 171,
    height: 96,
  },
  aps: {
    id: "aps",
    displayName: "APS",
    image: apsLogo,
    width: 241,
    height: 70,
  },
  "royal-society": {
    id: "royal-society",
    displayName: "Royal Society",
    image: royalSocietyLogo,
    width: 96,
    height: 96,
  },
  frontiers: {
    id: "frontiers",
    displayName: "Frontiers",
    image: frontiersLogo,
    width: 250,
    height: 73,
  },
  acs: {
    id: "acs",
    displayName: "ACS",
    image: acsLogo,
    width: 360,
    height: 91,
  },
  acm: {
    id: "acm",
    displayName: "ACM",
    image: acmLogo,
    width: 96,
    height: 96,
  },
  "taylor-and-francis": {
    id: "taylor-and-francis",
    displayName: "Taylor & Francis",
    image: taylorAndFrancisLogo,
    width: 40,
    height: 40,
  },
  oxford: {
    id: "oxford",
    displayName: "Oxford University Press",
    image: oxfordLogo,
    width: 340,
    height: 96,
  },
  elsevier: {
    id: "elsevier",
    displayName: "Elsevier",
    image: elsevierLogo,
    width: 87,
    height: 96,
  },
  springer: {
    id: "springer",
    displayName: "Springer Nature",
    image: springerLogo,
    width: 360,
    height: 35,
  },
  sage: {
    id: "sage",
    displayName: "SAGE Publishing",
    image: sageLogo,
    width: 246,
    height: 96,
  },
  mdpi: {
    id: "mdpi",
    displayName: "MDPI",
    image: mdpiLogo,
    width: 145,
    height: 96,
  },
};

const CORPORATE_SUFFIX_PATTERNS = [
  /\s+b\s+v$/,
  /\s+s\s+a$/,
  /\s+s\s+r\s+l$/,
  /\s+(?:bv|sa|srl|inc|incorporated|ltd|limited|llc|gmbh|plc|corp|corporation|co|ag|kgaa|lp|llp|oy|ab)$/,
];

/**
 * Normalizes a publisher string for exact whole-name matching:
 * strips accents, lowercases, expands "&" to "and", replaces punctuation with spaces,
 * collapses whitespace, and trims trailing corporate suffixes (never stripping "aps").
 */
export function normalizePublisherName(
  raw: string | null | undefined,
): string {
  if (typeof raw !== "string") return "";

  let normalized = raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[.,\-_/'"’()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return "";

  let previous = "";
  while (normalized !== previous) {
    previous = normalized;
    for (const pattern of CORPORATE_SUFFIX_PATTERNS) {
      normalized = normalized.replace(pattern, "").trim();
    }
  }

  return normalized;
}

/**
 * Whole-name alias map (normalized publisher name -> canonical logo ID).
 * Exact matches only — never substring or fuzzy matching.
 */
export const PUBLISHER_LOGO_ALIASES: ReadonlyMap<string, PublisherLogoId> =
  new Map<string, PublisherLogoId>([
    // IEEE
    ["ieee", "ieee"],
    ["institute of electrical and electronics engineers", "ieee"],
    ["the institute of electrical and electronics engineers", "ieee"],
    ["ieee xplore", "ieee"],

    // APS
    ["aps", "aps"],
    ["american physical society", "aps"],
    ["aps physics", "aps"],
    ["aps publications", "aps"],

    // Royal Society (distinct from Royal Society of Chemistry, etc.)
    ["royal society", "royal-society"],
    ["royalsociety", "royal-society"],
    ["the royal society", "royal-society"],
    ["royal society publishing", "royal-society"],

    // Frontiers
    ["frontiers", "frontiers"],
    ["frontiers media", "frontiers"],
    ["frontiers research foundation", "frontiers"],

    // ACS
    ["acs", "acs"],
    ["american chemical society", "acs"],
    ["acs publications", "acs"],

    // ACM
    ["acm", "acm"],
    ["association for computing machinery", "acm"],
    ["acm digital library", "acm"],

    // Taylor & Francis (includes Prisma enum TaylorAFrancis)
    ["taylor and francis", "taylor-and-francis"],
    ["taylorafrancis", "taylor-and-francis"],
    ["taylor and francis group", "taylor-and-francis"],
    ["taylor and francis online", "taylor-and-francis"],
    ["taylor and francis publications", "taylor-and-francis"],
    ["tandf", "taylor-and-francis"],

    // Oxford (Oxford University Press / Oxford Academic)
    ["oxford", "oxford"],
    ["oxford university press", "oxford"],
    ["oup", "oxford"],
    ["oxford academic", "oxford"],

    // Elsevier (also matches Prisma enum ElSevier and Elsevier B.V.)
    ["elsevier", "elsevier"],
    ["elsevier science", "elsevier"],
    ["elsevier publishing", "elsevier"],

    // Springer / Springer Nature (distinct from standalone Nature)
    ["springer", "springer"],
    ["springer nature", "springer"],
    ["springer verlag", "springer"],
    ["springer science and business media", "springer"],
    ["springer international publishing", "springer"],

    // SAGE
    ["sage", "sage"],
    ["sage publishing", "sage"],
    ["sage publications", "sage"],
    ["sage journals", "sage"],

    // MDPI
    ["mdpi", "mdpi"],
    ["multidisciplinary digital publishing institute", "mdpi"],
  ]);

/**
 * Resolves a publisher string to its logo asset using exact whole-name matching.
 * Returns null if the publisher is missing or unmapped (caller falls back to book icon).
 */
export function getPublisherLogo(
  publisher: string | null | undefined,
): PublisherLogoAsset | null {
  const normalized = normalizePublisherName(publisher);
  if (!normalized) return null;
  const logoId = PUBLISHER_LOGO_ALIASES.get(normalized);
  return logoId ? PUBLISHER_LOGOS[logoId] : null;
}
