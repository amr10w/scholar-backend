"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { EMPTY_COMPANY_FILTERS, EMPTY_FILTERS } from "../jobs.constants";
import type { CompanyFilters, JobFilters, JobsTabId } from "../jobs.type";
import CareerMapPanel from "./CareerMapPanel";
import CompaniesPanel from "./CompaniesPanel";

export default function JobsHubClient({
  initialTab = "career-map",
}: {
  initialTab?: JobsTabId;
}) {
  const searchParams = useSearchParams();
  const paramTab = searchParams?.get("tab");
  const activeTab: JobsTabId =
    paramTab === "companies"
      ? "companies"
      : paramTab === "career-map"
        ? "career-map"
        : initialTab;

  // Each page keeps its own isolated filter state & map selection across tab switches
  const [jobFilters, setJobFilters] = useState<JobFilters>(EMPTY_FILTERS);
  const [brandSearch, setBrandSearch] = useState("");
  const [companyFilters, setCompanyFilters] = useState<CompanyFilters>(
    EMPTY_COMPANY_FILTERS,
  );

  return (
    <div className="flex w-full min-w-0 flex-col gap-6">
      {activeTab === "companies" ? (
        <CompaniesPanel
          filters={companyFilters}
          onFiltersChange={setCompanyFilters}
        />
      ) : (
        <CareerMapPanel
          filters={jobFilters}
          onFiltersChange={setJobFilters}
          brandSearch={brandSearch}
          onBrandSearchChange={setBrandSearch}
        />
      )}
    </div>
  );
}
