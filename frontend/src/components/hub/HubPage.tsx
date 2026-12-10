import type { ReactNode } from "react";
import CatalogPage from "@/src/components/catalog/CatalogPage";
import HubInfoCard, { type HubInfoCardProps } from "./HubInfoCard";
import HubTabs from "./HubTabs";
import { HUBS, type HubId } from "./hubs";

interface HubPageProps {
  hub: HubId;
  info: HubInfoCardProps;
  /** Render as a <div> when the route's layout already provides <main>. */
  as?: "main" | "div";
  children: ReactNode;
}

/** The dashboard header every hub tab shares: hub title, this tab's info card and stats, the tab bar. */
export default function HubPage({ hub, info, as, children }: HubPageProps) {
  return (
    <CatalogPage
      as={as}
      title={HUBS[hub].title}
      description={HUBS[hub].description}
    >
      <div className="flex w-full min-w-0 flex-col gap-6">
        <HubInfoCard {...info} />
        <HubTabs hub={hub} />
        {children}
      </div>
    </CatalogPage>
  );
}
