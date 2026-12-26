import type {
  AcademicResearcher,
  CoAuthor,
  FieldShare,
  PaperSort,
  ResearchPaper,
  ResearcherCardStats,
  ResearcherFilters,
  ResearcherSummary,
  ScholarAuthor,
  ScholarCollaborator,
  ScholarPaper,
  ScholarProfile,
  StaffResearchPaper,
} from "./researcher.type";

const PLACEHOLDER_VALUES = new Set([
  "",
  "unknown",
  "n/a",
  "na",
  "none",
  "null",
  "-",
  "—",
  "not specified",
  "unspecified",
]);

/** True for real values; false for empty strings and placeholder text like "Unknown". */
export function hasValue(value: string | null | undefined): value is string {
  return typeof value === "string" && !PLACEHOLDER_VALUES.has(value.trim().toLowerCase());
}

/** Returns a safe http(s) URL string, or undefined if missing or unsafe. */
export function safeExternalUrl(value: string | null | undefined): string | undefined {
  if (!hasValue(value)) return undefined;
  const trimmed = value.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function fullName(
  researcher: Pick<AcademicResearcher, "firstName" | "lastName"> & { name?: string },
): string {
  if (typeof researcher.name === "string" && researcher.name.trim()) {
    return researcher.name.trim();
  }
  return [researcher.firstName, researcher.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
}

const TITLE_PREFIX =
  /^(Professor\.|Professor|Prof\.|Prof|Dr\.|Dr|Eng\.|PhD Candidate at|PhD Candidate|Associate Professor|Assistant Professor|Ph\.D\.|MSc)\s+/i;

/** Mirrors the backend's cleanName: drops academic titles and anything after a comma. */
export function cleanName(name: string): string {
  let cleaned = name.trim();
  while (TITLE_PREFIX.test(cleaned)) cleaned = cleaned.replace(TITLE_PREFIX, "");
  return cleaned.replace(/,.*/, "").trim();
}

function withoutTrailingNote(label: string): string {
  return label.trim().replace(/(?:^|\s)\([^()]*\)$/u, "").trimEnd();
}

function firstLetter(word: string): string {
  return word.match(/\p{L}/u)?.[0] ?? "";
}

export function getInitials(name: string): string {
  const initials = withoutTrailingNote(cleanName(name))
    .split(/\s+/)
    .map(firstLetter)
    .filter(Boolean);
  if (initials.length === 0) return "?";
  const [first] = initials;
  const last = initials.length > 1 ? initials.at(-1) : "";
  return `${first}${last}`.toUpperCase();
}

/** Splits a free-form topics value ("A / B, C" or ["A", "B"]) into unique trimmed labels. */
export function toTopicList(value: unknown): string[] {
  const raw: unknown[] = Array.isArray(value) ? value.flat() : [value];
  const seen = new Set<string>();
  const topics: string[] = [];

  for (const item of raw) {
    if (typeof item !== "string") continue;
    for (const part of item.split(/[\/,;|]/)) {
      const topic = part.trim();
      const key = topic.toLowerCase();
      if (!hasValue(topic) || seen.has(key)) continue;
      seen.add(key);
      topics.push(topic);
    }
  }
  return topics;
}

const KNOWN_ABBREVIATIONS: Record<string, string> = {
  "cairo university": "Cairo Univ",
  "american university in cairo": "AUC",
  "the american university in cairo": "AUC",
  "alexandria university": "Alex Univ",
  "ain shams university": "Ain Shams",
  "mansoura university": "Mansoura U",
  "zewail city of science and technology": "Zewail City",
  "zewail city of science, technology and innovation": "Zewail City",
  "zewail city of science": "Zewail City",
  "german university in cairo": "GUC",
  "british university in egypt": "BUE",
  "nile university": "Nile Univ",
  "helwan university": "Helwan Univ",
  "assiut university": "Assiut Univ",
  "egypt-japan university of science and technology": "E-JUST",
};

const MINOR_WORDS = new Set(["of", "in", "the", "for", "and", "at", "de"]);

/** Short badge label for an institution, or undefined when none can be derived. */
export function abbreviateUniversity(name: string | null | undefined): string | undefined {
  const trimmed = withoutTrailingNote(name ?? "");
  if (!hasValue(trimmed)) return undefined;
  const known = KNOWN_ABBREVIATIONS[trimmed.toLowerCase()];
  if (known) return known;
  if (trimmed.length <= 14) return trimmed;

  const acronym = trimmed
    .split(/[\s,\-]+/)
    .filter((word) => word.length > 1 && !MINOR_WORDS.has(word.toLowerCase()))
    .map(firstLetter)
    .join("")
    .toUpperCase();
  return acronym.length >= 2 ? acronym : undefined;
}

export function toResearcherSummary(researcher: AcademicResearcher): ResearcherSummary {
  const name = fullName(researcher);
  const university = hasValue(researcher.institutionName)
    ? researcher.institutionName.trim()
    : undefined;

  const positionParts = [
    researcher.title,
    researcher.department,
    researcher.faculty ?? researcher.affiliation,
  ]
    .filter(hasValue)
    .map((part) => part.trim())
    .filter(
      (part, index, parts) =>
        part.toLowerCase() !== university?.toLowerCase() &&
        parts.findIndex((other) => other.toLowerCase() === part.toLowerCase()) === index,
    );

  const tags = toTopicList([
    researcher.researchInterests,
    researcher.mainTopic,
    researcher.subtopics,
  ]);

  const bio = hasValue(researcher.bio) ? researcher.bio.trim() : undefined;

  const hasCitations = typeof researcher.citations === "number" && researcher.citations >= 0;
  const hasPapers = typeof researcher.papersCount === "number" && researcher.papersCount > 0;
  const hasHIndex = typeof researcher.hIndex === "number" && researcher.hIndex >= 0;
  const stats: ResearcherCardStats | undefined =
    hasCitations || hasPapers || hasHIndex
      ? {
          ...(hasPapers ? { publications: researcher.papersCount } : {}),
          ...(hasCitations ? { citations: researcher.citations as number } : {}),
          ...(hasHIndex ? { hIndex: researcher.hIndex as number } : {}),
        }
      : undefined;

  return {
    id: researcher.id,
    name,
    initials: getInitials(name),
    position: positionParts.length ? positionParts.join(", ") : undefined,
    university,
    universityAbbr: abbreviateUniversity(university),
    ...(bio ? { bio } : {}),
    ...(stats ? { stats } : {}),
    tags,
    scholarId: researcher.scholarId ?? null,
    createdAt: researcher.createdAt,
  };
}

export const EMPTY_RESEARCHER_FILTERS: ResearcherFilters = {
  search: "",
  paperTitle: "",
  topics: [],
  departments: [],
  faculties: [],
  universities: [],
};

/** Stable key for a filter combination; searches are trimmed so trailing spaces don't refetch. */
export function researcherFiltersKey(filters: ResearcherFilters): string {
  return JSON.stringify({
    search: filters.search.trim(),
    paperTitle: filters.paperTitle.trim(),
    topics: [...filters.topics].sort(),
    departments: [...filters.departments].sort(),
    faculties: [...filters.faculties].sort(),
    universities: [...filters.universities].sort(),
  });
}

export function hasActiveResearcherFilters(filters: ResearcherFilters): boolean {
  return researcherFiltersKey(filters) !== researcherFiltersKey(EMPTY_RESEARCHER_FILTERS);
}

/** Appends incoming researchers while preserving order and preventing duplicate ids. */
export function mergeUniqueResearchers(
  existing: AcademicResearcher[],
  incoming: AcademicResearcher[],
): AcademicResearcher[] {
  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

/** 3200 → "3.2k", 12100 → "12.1k", 1250000 → "1.3M". */
export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${trimZero((value / 1_000_000).toFixed(1))}M`;
  if (abs >= 1_000) return `${trimZero((value / 1_000).toFixed(1))}k`;
  return String(value);
}

function trimZero(value: string): string {
  return value.endsWith(".0") ? value.slice(0, -2) : value;
}

export function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

const AVATAR_TONES = ["bg-accent-600", "bg-primary-500", "bg-accent-700", "bg-primary-600"];

/** Stable avatar background per researcher so the grid isn't one flat colour. */
export function avatarTone(id: number): string {
  return AVATAR_TONES[Math.abs(id) % AVATAR_TONES.length];
}

/* ---- Profile helpers ---- */

export function googleScholarUrl(researcher: AcademicResearcher): string {
  const direct = safeExternalUrl(researcher.googleScholarLink);
  if (direct) return direct;

  const storedId = researcher.scholarId?.trim() ?? "";
  if (hasValue(storedId) && !/^\d+$/.test(storedId)) {
    return `https://scholar.google.com/citations?user=${encodeURIComponent(storedId)}`;
  }
  const query = `author:"${cleanName(fullName(researcher))}"`;
  return `https://scholar.google.com/scholar?q=${encodeURIComponent(query)}`;
}

export function semanticScholarUrl(
  researcher: AcademicResearcher,
  scholar: ScholarProfile | null | undefined,
): string {
  if (scholar?.url) return scholar.url;
  const query = cleanName(fullName(researcher));
  return `https://www.semanticscholar.org/search?q=${encodeURIComponent(query)}`;
}

export interface ResearcherExternalLink {
  label: string;
  href: string;
}

/** Additional verified academic/professional profile links from universityStaff. */
export function researcherExternalLinks(
  researcher: AcademicResearcher,
): ResearcherExternalLink[] {
  const candidates: Array<{ label: string; url: string | null | undefined }> = [
    { label: "ORCID", url: researcher.orcidLink },
    { label: "Scopus", url: researcher.scopusLink },
    { label: "ResearchGate", url: researcher.researchGateLink },
    { label: "LinkedIn", url: researcher.linkedInLink ?? researcher.linkedinUrl },
    { label: "University Profile", url: researcher.universityProfileLink },
    { label: "CV", url: researcher.cvLink },
    { label: "Academia", url: researcher.academiaLink },
  ];

  const links: ResearcherExternalLink[] = [];
  const seen = new Set<string>();
  for (const { label, url } of candidates) {
    const href = safeExternalUrl(url);
    if (!href || seen.has(href)) continue;
    seen.add(href);
    links.push({ label, href });
  }
  return links;
}

/** Converts local DB StaffResearchPaper rows into PapersTab view-model items. */
export function staffPapersToResearchPapers(
  papers: StaffResearchPaper[] | undefined,
): ResearchPaper[] {
  if (!papers?.length) return [];
  return papers.map((paper) => {
    const directUrl =
      safeExternalUrl(paper.url) ??
      (hasValue(paper.doi)
        ? `https://doi.org/${encodeURIComponent(paper.doi.trim())}`
        : undefined);
    return {
      id: `local-${paper.id}`,
      title: paper.title?.trim() || "Untitled paper",
      year: paper.publicationYear ?? undefined,
      venue: hasValue(paper.journalTitle) ? paper.journalTitle.trim() : undefined,
      citations: 0,
      url: directUrl,
    };
  });
}

const MAX_FIELD_SLICES = 5;

/** Paper counts per field of study, largest first; the tail folds into "Other". */
export function aggregateFields(papers: ScholarPaper[]): FieldShare[] {
  const counts = new Map<string, number>();
  for (const paper of papers) {
    for (const field of new Set(paper.fieldsOfStudy ?? [])) {
      if (!hasValue(field)) continue;
      counts.set(field, (counts.get(field) ?? 0) + 1);
    }
  }

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const head = sorted.slice(0, MAX_FIELD_SLICES);
  const tailCount = sorted.slice(MAX_FIELD_SLICES).reduce((sum, [, count]) => sum + count, 0);
  if (tailCount > 0) head.push(["Other", tailCount]);

  const total = head.reduce((sum, [, count]) => sum + count, 0);
  return head.map(([name, count]) => ({ name, count, share: total ? count / total : 0 }));
}

function toPaper(paper: ScholarPaper): ResearchPaper {
  return {
    id: paper.paperId,
    title: paper.title?.trim() || "Untitled paper",
    year: paper.year ?? undefined,
    venue: hasValue(paper.venue) ? paper.venue.trim() : undefined,
    citations: paper.citationCount ?? 0,
    url: paper.url ?? undefined,
  };
}

function toCoAuthor(collaborator: ScholarCollaborator, index: number): CoAuthor {
  return {
    id: collaborator.id ?? `${collaborator.name}-${index}`,
    name: collaborator.name,
    count: collaborator.count,
    url: collaborator.id
      ? `https://www.semanticscholar.org/author/${collaborator.id}`
      : undefined,
  };
}

export function toScholarProfile(
  author: ScholarAuthor,
  collaborators: ScholarCollaborator[] = [],
): ScholarProfile {
  const papers = author.papers ?? [];
  return {
    authorId: author.authorId,
    url: author.url ?? `https://www.semanticscholar.org/author/${author.authorId}`,
    primaryField: hasValue(author.primaryField) ? author.primaryField : undefined,
    stats: {
      hIndex: author.hIndex ?? 0,
      publications: author.paperCount ?? papers.length,
      citations: author.citationCount ?? 0,
    },
    papers: papers.map(toPaper),
    coAuthors: collaborators
      .filter((collaborator) => hasValue(collaborator.name))
      .map(toCoAuthor)
      .sort((a, b) => b.count - a.count),
    fields: aggregateFields(papers),
  };
}

export function filterAndSortPapers(
  papers: ResearchPaper[],
  query: string,
  sort: PaperSort,
): ResearchPaper[] {
  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? papers.filter((paper) => paper.title.toLowerCase().includes(needle))
    : [...papers];

  // Papers without a year sink to the bottom for both year orders
  const year = (paper: ResearchPaper, fallback: number) => paper.year ?? fallback;
  const comparators: Record<PaperSort, (a: ResearchPaper, b: ResearchPaper) => number> = {
    newest: (a, b) => year(b, -Infinity) - year(a, -Infinity),
    oldest: (a, b) => year(a, Infinity) - year(b, Infinity),
    cited: (a, b) => b.citations - a.citations,
  };
  return filtered.sort(comparators[sort]);
}
