import { api } from "@/src/lib/api-client";
import type { HeroStat } from "@/src/features/tools/tools.type";

/** Headline counts from the backend's GET /api/stats. */
export interface HubStats {
  research: {
    researchers: number;
    universities: number;
    faculties: number;
    papers: number;
    authors: number;
    publications: number;
    publishers: number;
    projects: number;
    projectUniversities: number;
  };
  industry: {
    jobs: number;
    companies: number;
    branches: number;
    countries: number;
    cities: number;
  };
}

/** The counts, or null when the backend can't be reached: hub pages still render without them. */
export async function getHubStats(): Promise<HubStats | null> {
  try {
    const res = await api.get<{ data: HubStats }>("/stats");
    return res.data.data;
  } catch {
    return null;
  }
}

/** Hero stat cards from label/value pairs (plain digits, so the count-up animation can parse them). */
export const heroStats = (
  pairs: [label: string, value: number][],
): HeroStat[] =>
  pairs.map(([label, value]) => ({ label, value: String(value) }));
