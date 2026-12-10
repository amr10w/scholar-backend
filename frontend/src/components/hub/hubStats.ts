import { api } from "@/src/lib/api-client";
import type { StatItem } from "./HubInfoCard";

/** Headline counts from the backend's GET /api/stats. */
export interface HubStats {
  research: {
    researchers: number;
    universities: number;
    faculties: number;
    papers: number;
    publications: number;
    publishers: number;
    projects: number;
  };
  industry: { jobs: number; companies: number; countries: number };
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

/** Stat items for an info card. Distinct-value counts of zero (no data yet) are left out. */
export const statItems = (
  pairs: [label: string, value: number, always?: boolean][],
): StatItem[] =>
  pairs
    .filter(([, value, always]) => always || value > 0)
    .map(([label, value]) => ({ label, value: value.toLocaleString("en-US") }));
