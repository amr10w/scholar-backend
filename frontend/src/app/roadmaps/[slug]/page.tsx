import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionHeading, ToolsContainer, ToolsHero } from "@/src/features/tools";
import {
  RoadmapTimeline,
  TierExplorer,
  UniversityMatrix,
  getRoadmap,
  getRoadmaps,
  roadmapStats,
} from "@/src/features/roadmaps";

type Params = Promise<{ slug: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return getRoadmaps().map((r) => ({ slug: r.slug }));
}

export async function generateMetadata(props: { params: Params }): Promise<Metadata> {
  const r = getRoadmap((await props.params).slug);
  return r ? { title: `NEXUS | ${r.title} Roadmap`, description: r.summary } : {};
}

export default async function RoadmapPage(props: { params: Params }) {
  const roadmap = getRoadmap((await props.params).slug);
  if (!roadmap) notFound();
  const s = roadmapStats(roadmap);
  const single = roadmap.tiers.length === 1;

  return (
    <>
      <ToolsHero
        intent="accent"
        eyebrow="NEXUS Roadmaps"
        title={
          <>
            {roadmap.title}
            <br />
            <em>roadmap</em>.
          </>
        }
        body={roadmap.summary}
        stats={[
          single ? { value: String(s.topics), label: "Topics" } : { value: String(s.tiers), label: "Tiers" },
          { value: String(s.courses), label: "Courses" },
          { value: String(s.universities), label: "Universities" },
          { value: String(s.resources), label: "Shared links" },
        ]}
      />

      <ToolsContainer>
        {single ? (
          <section className="mt-14">
            <TierExplorer tier={roadmap.tiers[0]} />
          </section>
        ) : (
          <>
            <section className="mt-18 flex flex-col gap-8">
              <SectionHeading
                intent="accent"
                label="The path"
                title="Tier by tier"
                subtitle="Each tier builds on the one before. Open a tier to compare its courses, filter by topic, and find the lectures."
              />
              <RoadmapTimeline roadmap={roadmap} />
            </section>

            <section className="mt-20 flex flex-col gap-8">
              <SectionHeading
                intent="accent"
                label="By university"
                title="Where each tier is taught"
                subtitle="Year and term of each course (Y2 · T1 = second year, first term). Hover a cell for the course name."
              />
              <UniversityMatrix roadmap={roadmap} />
            </section>
          </>
        )}
      </ToolsContainer>
    </>
  );
}
