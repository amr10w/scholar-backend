import type { Metadata } from "next";
import { Cpu, Map as MapIcon, Network } from "lucide-react";
import Card from "@/src/components/ui/Card/Card";
import { HubPage } from "@/src/components/hub";
import { SectionHeading } from "@/src/features/tools";
import { getRoadmaps, roadmapHref, roadmapStats, universities } from "@/src/features/roadmaps";

export const metadata: Metadata = {
  title: "NEXUS | Roadmaps",
  description:
    "Free study roadmaps built from what Egyptian engineering faculties actually teach: courses, topics, lectures and material, tier by tier.",
};

const ICONS: Record<string, typeof Cpu> = { "digital-electronics": Cpu, networks: Network };

export default function RoadmapsHubPage() {
  const roadmaps = getRoadmaps();
  const stats = roadmaps.map((r) => ({ r, s: roadmapStats(r) }));
  const allCourses = roadmaps.flatMap((r) => r.tiers.flatMap((t) => t.courses));

  return (
    <HubPage
      hub="research"
      as="div"
      info={{
        title: "Study Roadmaps",
        icon: <MapIcon className="size-8" />,
        headline: (
          <>
            Learn it in order,
            <br />
            <em>from the courses that teach it</em>.
          </>
        ),
        body:
          "Each roadmap lines up the courses taught across Egyptian engineering faculties, shows which topics each one covers, and links to the lectures and material students shared.",
        stats: [
          { value: String(roadmaps.length), label: "Roadmaps" },
          { value: String(allCourses.length), label: "Courses" },
          { value: String(universities(allCourses).length), label: "Universities" },
          { value: String(stats.reduce((n, x) => n + x.s.resources, 0)), label: "Shared links" },
        ],
      }}
    >
      <section className="flex flex-col gap-8">
        <SectionHeading intent="accent" label="Roadmaps" title="Pick a track" />
        <div className="grid gap-5 lg:grid-cols-2">
          {stats.map(({ r, s }) => {
            const Icon = ICONS[r.slug] ?? Cpu;
            return (
              <Card
                key={r.slug}
                href={roadmapHref(r.slug)}
                intent="accent"
                variant="outlined"
                icon={<Icon className="h-11 w-11" />}
                title={r.title}
                description={`${r.summary} ${s.tiers > 1 ? `${s.tiers} tiers, ` : ""}${s.courses} courses from ${s.universities} universities.`}
                callToAction="Open roadmap"
                className="h-full border!"
              />
            );
          })}
        </div>
      </section>
    </HubPage>
  );
}
