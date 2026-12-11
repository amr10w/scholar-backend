import type { ReactNode } from "react";
import CatalogPage from "@/src/components/catalog/CatalogPage";
import { ToolsContainer, ToolsHero } from "@/src/features/tools";
import type { HeroStat } from "@/src/features/tools/tools.type";
import HubInfoCard from "./HubInfoCard";
import HubTabs from "./HubTabs";
import { HUB_HEADER, HUBS, type HubId } from "./hubs";

/** What a hub tab says about itself. Each header style uses the parts it needs. */
export interface HubInfo {
  /** Compact card: short title next to the icon. */
  title: string;
  icon: ReactNode;
  /** Large hero: two-line headline, usually with an <em> emphasis. */
  headline: ReactNode;
  body: string;
  stats?: HeroStat[];
}

interface HubPageProps {
  hub: HubId;
  info: HubInfo;
  /** Render as a <div> when the route's layout already provides <main>. */
  as?: "main" | "div";
  children: ReactNode;
}

/** The header every hub tab shares, then the hub's tab bar. Style is chosen by HUB_HEADER in hubs.ts. */
export default function HubPage({
  hub,
  info,
  as: Tag = "main",
  children,
}: HubPageProps) {
  const h = HUBS[hub];

  if (HUB_HEADER === "hero") {
    return (
      <Tag
        className={Tag === "main" ? "w-full flex-1 pb-25 font-main" : undefined}
      >
        <ToolsHero
          eyebrow={h.title}
          intent={h.intent}
          title={info.headline}
          body={info.body}
          stats={info.stats}
        />
        <ToolsContainer className="mt-8 flex min-w-0 flex-col gap-8">
          <HubTabs hub={hub} />
          {children}
        </ToolsContainer>
      </Tag>
    );
  }

  return (
    <CatalogPage as={Tag} title={h.title} description={h.description}>
      <div className="flex w-full min-w-0 flex-col gap-6">
        <HubInfoCard
          title={info.title}
          icon={info.icon}
          description={info.body}
          stats={info.stats}
        />
        <HubTabs hub={hub} />
        {children}
      </div>
    </CatalogPage>
  );
}
