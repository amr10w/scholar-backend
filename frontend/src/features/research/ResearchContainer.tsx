import ResearchListSkeleton from "./ResearchListSkeleton";
import { Suspense } from "react";
import { Library } from "lucide-react";
import { User } from "@/src/components/Icons/User";
import { Document } from "@/src/components/Icons/Document";
import { Browser } from "@/src/components/Icons/Browser";
import {
  HubInfoCard,
  HubTabs,
  type HubInfoCardProps,
} from "@/src/components/hub";
import PapersExplorer from "./papers/PapersExplorer";
import { PublicationsPanel } from "./publications";
import { ResearchersPanel } from "./researchers";
import { ProjectsPanel } from "./projects";
import { TabType } from "./Research.type";

const RESEARCH_DATA: Record<TabType, HubInfoCardProps> = {
  researchers: {
    title: "Explore Researchers",
    icon: <User />,
    description:
      "Browse academic profiles, research areas, and publications to find experts in your field",
    stats: [
      { label: "Researchers", value: 879 },
      { label: "Universities", value: 481 },
      { label: "Topics", value: 17 },
    ],
  },
  papers: {
    title: "Discover Academic Papers",
    icon: <Document />,
    description:
      "Explore academic papers and citation networks across top journals and research platforms.",
  },
  publications: {
    title: "Compare Publications",
    icon: <Library className="size-8" />,
    description:
      "Search journals and transactions by title, acronym or ISSN to compare publication metrics and fees.",
  },
  projects: {
    title: "Explore Graduation Projects",
    icon: <Browser />,
    description:
      "Discover real student projects, explore ideas, and get inspired for your own work",
  },
};

const ResearchContainer = ({ activeTab }: { activeTab: TabType }) => {
  const currentInfo = RESEARCH_DATA[activeTab];

  return (
    <div className="flex w-full min-w-0 flex-col gap-6">
      {/* Info Card */}
      <HubInfoCard {...currentInfo} />

      {/* Tabs */}
      <HubTabs hub="research" />

      {/* Content */}
      {activeTab === "publications" ? (
        <Suspense fallback={<ResearchListSkeleton tab="publications" />}>
          <PublicationsPanel />
        </Suspense>
      ) : activeTab === "researchers" ? (
        <Suspense fallback={<ResearchListSkeleton tab="researchers" />}>
          <ResearchersPanel />
        </Suspense>
      ) : activeTab === "projects" ? (
        <Suspense fallback={<ResearchListSkeleton tab="projects" />}>
          <ProjectsPanel />
        </Suspense>
      ) : (
        <Suspense fallback={<ResearchListSkeleton tab="papers" />}>
          <PapersExplorer />
        </Suspense>
      )}
    </div>
  );
};

export default ResearchContainer;
