import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ToolsContainer, ToolsHero } from "@/src/features/tools";
import {
  TierBreadcrumb,
  TierExplorer,
  TierPager,
  getRoadmaps,
  getTier,
  universities,
} from "@/src/features/roadmaps";

type Params = Promise<{ slug: string; tier: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return getRoadmaps().flatMap((r) => r.tiers.map((t) => ({ slug: r.slug, tier: t.slug })));
}

export async function generateMetadata(props: { params: Params }): Promise<Metadata> {
  const { slug, tier } = await props.params;
  const found = getTier(slug, tier);
  if (!found) return {};
  return {
    title: `NEXUS | Tier ${found.tier.number}: ${found.tier.title} · ${found.roadmap.title} Roadmap`,
    description: `${found.tier.courses.length} courses covering ${found.tier.topics.slice(0, 6).join(", ")} and more.`,
  };
}

export default async function TierPage(props: { params: Params }) {
  const { slug, tier: tierSlug } = await props.params;
  const found = getTier(slug, tierSlug);
  if (!found) notFound();
  const { roadmap, tier, prev, next } = found;

  return (
    <>
      <ToolsHero
        intent="accent"
        eyebrow={`${roadmap.title} · Tier ${tier.number} of ${roadmap.tiers.length}`}
        title={tier.title}
        stats={[
          { value: String(tier.courses.length), label: "Courses" },
          { value: String(universities(tier.courses).length), label: "Universities" },
          { value: String(tier.topics.length), label: "Topics" },
          { value: String(new Set(tier.courses.flatMap((c) => c.resources.map((r) => r.url))).size), label: "Links" },
        ]}
      />
      <ToolsContainer>
        <div className="mt-10 mb-10">
          <TierBreadcrumb roadmap={roadmap} tier={tier} />
        </div>
        <TierExplorer tier={tier} />
        <div className="mt-16">
          <TierPager roadmap={roadmap} prev={prev} next={next} />
        </div>
      </ToolsContainer>
    </>
  );
}
