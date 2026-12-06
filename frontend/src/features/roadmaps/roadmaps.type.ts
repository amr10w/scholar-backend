// Shape written by scripts/import-roadmaps.mjs from the draw.io sources in content/roadmaps/.

export type ResourceKind = "drive" | "youtube" | "link";

export interface Resource {
  label: string;
  url: string;
  kind: ResourceKind;
}

/** A syllabus block, e.g. "Transport Layer" with its sub-topics. */
export interface OutlineSection {
  heading: string;
  items: string[];
}

export interface Course {
  university: string;
  /** "Second Year - First Term"; null when the diagram leaves it out. */
  term: string | null;
  /** null when the diagram only names the university. */
  title: string | null;
  instructors: string[];
  topics: string[];
  outline: OutlineSection[];
  resources: Resource[];
}

export interface Tier {
  number: number;
  slug: string;
  title: string;
  /** Legend order from the diagram. */
  topics: string[];
  courses: Course[];
}

export interface Roadmap {
  slug: string;
  title: string;
  summary: string;
  source: string;
  tiers: Tier[];
}

export interface RoadmapStats {
  tiers: number;
  courses: number;
  universities: number;
  topics: number;
  resources: number;
}
