// Server-side barrel for app/ pages. Client components import siblings directly,
// so the roadmap JSON (via roadmaps.data) never reaches a client bundle.
export { default as RoadmapTimeline } from "./components/RoadmapTimeline";
export { default as UniversityMatrix } from "./components/UniversityMatrix";
export { default as TierExplorer } from "./components/TierExplorer";
export { TierBreadcrumb, TierPager } from "./components/TierNav";
export { ROADMAPS_PATH, getRoadmap, getRoadmaps, getTier, roadmapHref, tierHref } from "./roadmaps.data";
export { roadmapStats, universities } from "./roadmaps.logic";
export type { Course, Roadmap, Tier } from "./roadmaps.type";
