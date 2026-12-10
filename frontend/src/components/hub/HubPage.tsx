import type { ReactNode } from "react";
import { ToolsContainer, ToolsHero } from "@/src/features/tools";
import type { HeroStat } from "@/src/features/tools/tools.type";
import HubTabs from "./HubTabs";
import { HUBS, type HubId } from "./hubs";

export interface HubHero {
  title: ReactNode;
  body?: string;
  stats?: HeroStat[];
}

interface HubPageProps {
  hub: HubId;
  hero: HubHero;
  /** Render as a <div> when the route's layout already provides <main>. */
  as?: "main" | "div";
  children: ReactNode;
}

/** The header every hub tab shares: a full-width hero with the tab's stats, then the hub's tab bar. */
export default function HubPage({
  hub,
  hero,
  as: Tag = "main",
  children,
}: HubPageProps) {
  const { title, intent } = HUBS[hub];
  return (
    <Tag
      className={Tag === "main" ? "w-full flex-1 pb-25 font-main" : undefined}
    >
      <ToolsHero {...hero} eyebrow={title} intent={intent} />
      <ToolsContainer className="mt-8 flex min-w-0 flex-col gap-8">
        <HubTabs hub={hub} />
        {children}
      </ToolsContainer>
    </Tag>
  );
}
