// Server-only by convention: imported by Server Components so the JSON stays out of client bundles.
// Regenerate the JSON with `npm run roadmaps:import` after editing content/roadmaps/*.drawio.
import digitalElectronics from "./data/digital-electronics.json";
import networks from "./data/networks.json";
import type { Roadmap, Tier } from "./roadmaps.type";

export const ROADMAPS_PATH = "/roadmaps";

const roadmaps = [digitalElectronics, networks] as Roadmap[];
const bySlug = new Map(roadmaps.map((r) => [r.slug, r]));

export const getRoadmaps = (): Roadmap[] => roadmaps;

export const getRoadmap = (slug: string): Roadmap | undefined => bySlug.get(slug);

export const getTier = (slug: string, tierSlug: string) => {
  const roadmap = bySlug.get(slug);
  const index = roadmap?.tiers.findIndex((t) => t.slug === tierSlug) ?? -1;
  if (!roadmap || index < 0) return undefined;
  return {
    roadmap,
    tier: roadmap.tiers[index] as Tier,
    prev: roadmap.tiers[index - 1],
    next: roadmap.tiers[index + 1],
  };
};

export const roadmapHref = (slug: string) => `${ROADMAPS_PATH}/${slug}`;
export const tierHref = (slug: string, tierSlug: string) => `${ROADMAPS_PATH}/${slug}/${tierSlug}`;
