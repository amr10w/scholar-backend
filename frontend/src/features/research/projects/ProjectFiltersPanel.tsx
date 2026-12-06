"use client";

import {
  CatalogFacetStatus,
  useCatalogFacets,
} from "@/src/components/catalog/CatalogFacetLoader";
import SearchableFacet, {
  textFacetOptions,
} from "@/src/components/ui/SearchableFacet/SearchableFacet";
import { ChevronDown } from "lucide-react";
import ResearchYearFilter from "../ResearchYearFilter";
import FilterAccordion from "@/src/components/ui/FilterAccordion/FilterAccordion";
import { buildProjectFilterParams, fetchProjectFacets } from "./project.api";
import type { ProjectFilters, Sponsorship } from "./project.type";
import { filtersKey } from "./project.utils";

interface ProjectFiltersPanelProps {
  filters: ProjectFilters;
  applied: ProjectFilters;
  searchPending: boolean;
  onChange: (filters: ProjectFilters) => void;
}

interface FilterSelectProps {
  id: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

const FilterSelect = ({
  id,
  label,
  value,
  options,
  onChange,
}: FilterSelectProps) => (
  <FilterAccordion
    label={label}
    activeCount={value ? 1 : 0}
    onClear={() => onChange("")}
  >
    <div className="relative">
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`w-full min-w-0 appearance-none cursor-pointer truncate rounded-xl border bg-neutral-900 py-1.5 pl-3 pr-8 text-sm tracking-normal outline-none transition-colors duration-200 focus-visible:border-accent-300 ${
          value
            ? "border-accent-300 text-accent-200"
            : "border-neutral-400 text-neutral-200"
        }`}
      >
        <option value="">{label}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-neutral-200"
        aria-hidden="true"
      />
    </div>
  </FilterAccordion>
);

const SPONSORSHIP_OPTIONS: { value: Exclude<Sponsorship, "">; label: string }[] = [
  { value: "sponsored", label: "Sponsored" },
  { value: "unsponsored", label: "Not sponsored" },
];

const ProjectFiltersPanel = ({
  filters,
  applied,
  searchPending,
  onChange,
}: ProjectFiltersPanelProps) => {
  const set = (patch: Partial<ProjectFilters>) =>
    onChange({ ...filters, ...patch });

  const pending = searchPending || filters.yearRange !== applied.yearRange;
  const { data: options, ...facetStatus } = useCatalogFacets(
    filtersKey(applied),
    (signal) => fetchProjectFacets(applied, signal),
    !pending,
  );
  const yearParams = buildProjectFilterParams({ ...applied, yearRange: null });

  return (
    <div className="flex w-full flex-col gap-1">
      <CatalogFacetStatus {...facetStatus} />
      <SearchableFacet
        label="University"
        options={textFacetOptions(options?.universities ?? [])}
        selected={filters.universities}
        onChange={(universities) => set({ universities })}
      />
      <SearchableFacet
        label="Project Field"
        options={textFacetOptions(options?.fields ?? [])}
        selected={filters.projectFields}
        onChange={(projectFields) => set({ projectFields })}
      />
      <ResearchYearFilter
        catalog="projects"
        value={filters.yearRange}
        onChange={(yearRange) => set({ yearRange })}
        params={yearParams}
        pending={searchPending}
      />
      <FilterSelect
        id="project-sponsorship"
        label="Sponsorship"
        value={filters.sponsorship}
        options={SPONSORSHIP_OPTIONS.filter(({ value }) =>
          value === filters.sponsorship || options?.sponsorships?.includes(value),
        )}
        onChange={(sponsorship) =>
          set({ sponsorship: sponsorship as Sponsorship })
        }
      />
    </div>
  );
};

export default ProjectFiltersPanel;
