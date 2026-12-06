// Pure helpers shared by server pages and the client explorer (no JSON imports here).
import type { Course, Roadmap, RoadmapStats, Tier } from "./roadmaps.type";

export const courseKey = (c: Course, i: number) => `${i}-${c.university}-${c.title ?? "untitled"}`;

/** "Second Year - First Term" -> "Y2 · T1"; unknown formats pass through unchanged. */
export const shortTerm = (term: string | null): string => {
  if (!term) return "";
  const ord: Record<string, number> = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5 };
  const parts = [...term.toLowerCase().matchAll(/(first|second|third|fourth|fifth)\s+(year|term)/g)];
  if (!parts.length) return term;
  const out: string[] = [];
  for (const [, n, kind] of parts) out.push(`${kind === "year" ? "Y" : "T"}${ord[n]}`);
  // "Y2 T2 Y4 T2" (an "or" term) -> "Y2·T2 / Y4·T2"
  const pairs: string[] = [];
  for (let i = 0; i < out.length; i += 2) pairs.push(out.slice(i, i + 2).join(" · "));
  return pairs.join(" / ");
};

/** "Ain Shams University" -> "Ain Shams". */
export const shortUniversity = (name: string) => name.replace(/\s*University\s*/i, " ").trim();

export const universities = (courses: Course[]) => [...new Set(courses.map((c) => c.university))].toSorted();

export const roadmapStats = (r: Roadmap): RoadmapStats => {
  const courses = r.tiers.flatMap((t) => t.courses);
  return {
    tiers: r.tiers.length,
    courses: courses.length,
    universities: universities(courses).length,
    topics: new Set(r.tiers.flatMap((t) => t.topics.map((x) => x.toLowerCase()))).size,
    resources: new Set(courses.flatMap((c) => c.resources.map((x) => x.url))).size,
  };
};

/** How many courses in the tier cover each topic, keeping legend order for ties. */
export const topicCoverage = (tier: Tier) => {
  const counts = new Map(tier.topics.map((t) => [t, 0]));
  for (const c of tier.courses) for (const t of c.topics) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].map(([topic, count]) => ({ topic, count }));
};

export interface CourseFilters {
  search: string;
  university: string;
  /** Every selected topic must be covered. */
  topics: string[];
}

export const EMPTY_COURSE_FILTERS: CourseFilters = { search: "", university: "", topics: [] };

export const filterCourses = (courses: Course[], f: CourseFilters) => {
  const terms = f.search.toLowerCase().split(/\s+/).filter(Boolean);
  return courses.filter((c) => {
    if (f.university && c.university !== f.university) return false;
    if (f.topics.length && !f.topics.every((t) => c.topics.includes(t))) return false;
    if (!terms.length) return true;
    const hay = [c.university, c.title ?? "", c.term ?? "", ...c.instructors, ...c.topics, ...c.outline.map((o) => o.heading)]
      .join(" ")
      .toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
};

/** University × tier grid for the roadmap overview: which courses each faculty offers per tier. */
export const universityMatrix = (r: Roadmap) =>
  universities(r.tiers.flatMap((t) => t.courses)).map((university) => ({
    university,
    cells: r.tiers.map((t) => t.courses.filter((c) => c.university === university)),
  }));
