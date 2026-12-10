import { Suspense } from "react";
import CatalogPage from "@/src/components/catalog/CatalogPage";
import { getHubStats, HUBS } from "@/src/components/hub";
import type { JobsTabId } from "../jobs.type";
import JobsHubClient from "./JobsHubClient";

export default async function JobsContainer({
  initialTab = "career-map",
}: {
  initialTab?: JobsTabId;
}) {
  const stats = await getHubStats();
  return (
    <CatalogPage
      title={HUBS.industry.title}
      description={HUBS.industry.description}
    >
      <Suspense fallback={null}>
        <JobsHubClient initialTab={initialTab} stats={stats?.industry} />
      </Suspense>
    </CatalogPage>
  );
}
