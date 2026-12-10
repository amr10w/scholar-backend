import { Suspense } from "react";
import CatalogPage from "@/src/components/catalog/CatalogPage";
import { HUBS } from "@/src/components/hub";
import type { JobsTabId } from "../jobs.type";
import JobsHubClient from "./JobsHubClient";

export default function JobsContainer({
  initialTab = "career-map",
}: {
  initialTab?: JobsTabId;
}) {
  return (
    <CatalogPage
      title={HUBS.industry.title}
      description={HUBS.industry.description}
    >
      <Suspense fallback={null}>
        <JobsHubClient initialTab={initialTab} />
      </Suspense>
    </CatalogPage>
  );
}
