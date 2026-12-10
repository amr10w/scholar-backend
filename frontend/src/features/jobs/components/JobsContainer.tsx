import { Suspense } from "react";
import {
  getHubStats,
  heroStats,
  HubPage,
  type HubHero,
  type HubStats,
} from "@/src/components/hub";
import type { JobsTabId } from "../jobs.type";
import JobsHubClient from "./JobsHubClient";

const HEROES: Record<JobsTabId, Omit<HubHero, "stats">> = {
  "career-map": {
    title: (
      <>
        Your next role,
        <br />
        <em>on the map</em>.
      </>
    ),
    body: "Browse open roles in research, engineering and industry, and filter them by field, level and location.",
  },
  companies: {
    title: (
      <>
        Meet the companies
        <br />
        <em>building the field</em>.
      </>
    ),
    body: "Explore semiconductor and engineering companies worldwide, where they are, and the roles they offer.",
  },
};

// Counts come from the database (GET /api/stats); without them the hero shows no stat cards.
const statsFor = (tab: JobsTabId, s: HubStats["industry"]) =>
  heroStats(
    tab === "companies"
      ? [
          ["Companies", s.companies],
          ["Branches", s.branches],
          ["Countries", s.countries],
          ["Open jobs", s.jobs],
        ]
      : [
          ["Jobs", s.jobs],
          ["Companies", s.companies],
          ["Countries", s.countries],
          ["Cities", s.cities],
        ],
  );

export default async function JobsContainer({
  initialTab = "career-map",
}: {
  initialTab?: JobsTabId;
}) {
  const stats = await getHubStats();
  return (
    <HubPage
      hub="industry"
      hero={{
        ...HEROES[initialTab],
        stats: stats ? statsFor(initialTab, stats.industry) : undefined,
      }}
    >
      <Suspense fallback={null}>
        <JobsHubClient initialTab={initialTab} />
      </Suspense>
    </HubPage>
  );
}
