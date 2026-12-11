import { Suspense } from "react";
import { Library } from "lucide-react";
import { User } from "@/src/components/Icons/User";
import { Document } from "@/src/components/Icons/Document";
import { Browser } from "@/src/components/Icons/Browser";
import {
  getHubStats,
  heroStats,
  HubPage,
  type HubInfo,
  type HubStats,
} from "@/src/components/hub";
import ResearchListSkeleton from "./ResearchListSkeleton";
import PapersExplorer from "./papers/PapersExplorer";
import { PublicationsPanel } from "./publications";
import { ResearchersPanel } from "./researchers";
import { ProjectsPanel } from "./projects";
import { TabType } from "./Research.type";

const INFO: Record<TabType, Omit<HubInfo, "stats">> = {
  researchers: {
    title: "Explore Researchers",
    icon: <User />,
    headline: (
      <>
        Find the people
        <br />
        <em>behind the research</em>.
      </>
    ),
    body: "Browse academic profiles, research areas, and publications to find experts in your field.",
  },
  papers: {
    title: "Discover Academic Papers",
    icon: <Document />,
    headline: (
      <>
        Read what
        <br />
        <em>they publish</em>.
      </>
    ),
    body: "Explore academic papers and citation networks across top journals and research platforms.",
  },
  publications: {
    title: "Compare Publications",
    icon: <Library className="size-8" />,
    headline: (
      <>
        Choose where
        <br />
        <em>to publish</em>.
      </>
    ),
    body: "Search journals and transactions by title, acronym or ISSN to compare publication metrics and fees.",
  },
  projects: {
    title: "Explore Graduation Projects",
    icon: <Browser />,
    headline: (
      <>
        Get inspired by
        <br />
        <em>graduation projects</em>.
      </>
    ),
    body: "Discover real student projects, explore ideas, and get inspired for your own work.",
  },
};

// Counts come from the database (GET /api/stats); without them the header shows no stats.
const statsFor = (tab: TabType, { research: r }: HubStats) =>
  heroStats(
    {
      researchers: [
        ["Researchers", r.researchers],
        ["Universities", r.universities],
        ["Faculties", r.faculties],
        ["Papers", r.papers],
      ],
      papers: [
        ["Papers", r.papers],
        ["Authors", r.authors],
      ],
      publications: [
        ["Publications", r.publications],
        ["Publishers", r.publishers],
      ],
      projects: [
        ["Projects", r.projects],
        ["Universities", r.projectUniversities],
      ],
    }[tab] as [string, number][],
  );

const PANELS: Record<TabType, React.ReactNode> = {
  researchers: <ResearchersPanel />,
  papers: <PapersExplorer />,
  publications: <PublicationsPanel />,
  projects: <ProjectsPanel />,
};

const ResearchContainer = async ({ activeTab }: { activeTab: TabType }) => {
  const stats = await getHubStats();

  return (
    <HubPage
      hub="research"
      info={{
        ...INFO[activeTab],
        stats: stats ? statsFor(activeTab, stats) : undefined,
      }}
    >
      <Suspense
        key={activeTab}
        fallback={<ResearchListSkeleton tab={activeTab} />}
      >
        {PANELS[activeTab]}
      </Suspense>
    </HubPage>
  );
};

export default ResearchContainer;
