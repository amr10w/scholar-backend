import type { Difficulty, QuestionSummary } from "./practice.type";

export type SolvedFilter = "all" | "todo" | "solved";

export interface PracticeFilters {
  search: string;
  section: string; // sectionSlug, "" = all
  difficulty: Difficulty | "";
  type: string;
  solved: SolvedFilter;
}

export const EMPTY_FILTERS: PracticeFilters = {
  search: "",
  section: "",
  difficulty: "",
  type: "",
  solved: "all",
};

const norm = (s: string) => s.toLowerCase().normalize("NFKD");

export function filterQuestions(
  questions: QuestionSummary[],
  f: PracticeFilters,
  solved: ReadonlySet<number>,
): QuestionSummary[] {
  // Every whitespace-separated term must match somewhere (title, topic, type, skills, or "#id").
  const terms = norm(f.search).split(/\s+/).filter(Boolean);

  return questions.filter((q) => {
    if (f.section && q.sectionSlug !== f.section) return false;
    if (f.difficulty && q.difficulty !== f.difficulty) return false;
    if (f.type && q.type !== f.type) return false;
    if (f.solved === "solved" && !solved.has(q.id)) return false;
    if (f.solved === "todo" && solved.has(q.id)) return false;
    if (!terms.length) return true;

    const haystack = norm(
      [`#${q.id}`, q.title, q.topic, q.type, q.section, ...q.skills].join(" "),
    );
    return terms.every((t) => haystack.includes(t));
  });
}

/** Filters <-> URL query, so a filtered view can be shared or bookmarked. */
export function filtersFromParams(params: URLSearchParams): PracticeFilters {
  const solved = params.get("status");
  return {
    search: params.get("q") ?? "",
    section: params.get("section") ?? "",
    difficulty: (params.get("level") as Difficulty | null) ?? "",
    type: params.get("type") ?? "",
    solved: solved === "todo" || solved === "solved" ? solved : "all",
  };
}

export function filtersToQuery(f: PracticeFilters): string {
  const p = new URLSearchParams();
  if (f.search) p.set("q", f.search);
  if (f.section) p.set("section", f.section);
  if (f.difficulty) p.set("level", f.difficulty);
  if (f.type) p.set("type", f.type);
  if (f.solved !== "all") p.set("status", f.solved);
  const s = p.toString();
  return s ? `?${s}` : "";
}
