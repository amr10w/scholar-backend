"use client";

import CatalogFacetLoader from "@/src/components/catalog/CatalogFacetLoader";
import SearchableFacet from "@/src/components/ui/SearchableFacet/SearchableFacet";
import Button from "@/src/components/ui/Button/Button";
import FilterAccordion from "@/src/components/ui/FilterAccordion/FilterAccordion";
import { OptionList } from "@/src/components/ui/OptionList/OptionList";
import {
  buildPublicationFacetParams,
  countPublicationFilters,
} from "./publication.api";
import {
  ACCESS_TYPE_LABELS,
  EMPTY_FILTERS,
  PUBLISHER_LABELS,
} from "./publication.constants";
import { parseMetricFacetSummary } from "./metricRange.utils";
import PublicationMetricFilter from "./PublicationMetricFilter";
import type {
  MetricRange,
  PublicationFacets,
  PublicationFilters,
} from "./publication.type";

interface PublicationFilterBarProps {
  filters: PublicationFilters;
  /** Debounced search term used to narrow the available facet options. */
  search?: string;
  onChange: (filters: PublicationFilters) => void;
}

interface FacetProps<T extends string | number> {
  label: string;
  options: { value: T; label: string; hint?: string }[];
  selected: T[];
  onChange: (values: T[]) => void;
}

function Facet<T extends string | number>({
  label,
  options,
  selected,
  onChange,
}: FacetProps<T>) {
  return (
    <FilterAccordion
      label={label}
      activeCount={selected.length}
      onClear={() => onChange([])}
    >
      {options.length ? (
        <OptionList
          options={options}
          selected={selected}
          onToggle={(value) =>
            onChange(
              selected.includes(value)
                ? selected.filter((item) => item !== value)
                : [...selected, value],
            )
          }
        />
      ) : (
        <p className="text-sm text-neutral-300">No options available.</p>
      )}
    </FilterAccordion>
  );
}

function labeledOptions<T extends string>(
  values: readonly (T | null | undefined)[],
  labels: Partial<Record<T, string>>,
) {
  return values
    .filter((value): value is T => typeof value === "string" && value.length > 0)
    .map((value) => ({ value, label: labels[value] ?? value }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export default function PublicationFilterBar({
  filters,
  search = "",
  onChange,
}: PublicationFilterBarProps) {
  const update = <Key extends keyof PublicationFilters>(
    key: Key,
    value: PublicationFilters[Key],
  ) => onChange({ ...filters, [key]: value });

  const updateImpactFactor = (range: MetricRange) =>
    onChange({
      ...filters,
      impactFactorMin: range.min,
      impactFactorMax: range.max,
    });

  const updateCitescore = (range: MetricRange) =>
    onChange({
      ...filters,
      citescoreMin: range.min,
      citescoreMax: range.max,
    });

  return (
    <div className="flex flex-col gap-1">
      <CatalogFacetLoader<PublicationFacets>
        catalog="publications"
        filters={buildPublicationFacetParams(filters, search)}
      >
        {(facets) => {
          const impactFactorSummary = parseMetricFacetSummary(
            facets.impactFactor,
          );
          const citescoreSummary = parseMetricFacetSummary(facets.citescore);

          return (
            <>
              <SearchableFacet
                label="Subject"
                options={facets.subjects.map((subject) => ({
                  value: subject.id,
                  label: subject.name,
                  hint: subject.domain?.name,
                }))}
                selected={filters.categoryIds}
                onChange={(value) => update("categoryIds", value)}
              />
              <Facet
                label="Publication type"
                options={facets.publicationTypes.map((value) => ({
                  value,
                  label: value,
                }))}
                selected={filters.publicationTypes}
                onChange={(value) => update("publicationTypes", value)}
              />
              <Facet
                label="Access model"
                options={labeledOptions(facets.accessModels, ACCESS_TYPE_LABELS)}
                selected={filters.accessModels}
                onChange={(value) => update("accessModels", value)}
              />
              <SearchableFacet
                label="Publisher"
                options={labeledOptions(facets.publishers, PUBLISHER_LABELS)}
                selected={filters.publishers}
                onChange={(value) => update("publishers", value)}
              />
              <Facet
                label="Latest quartile"
                options={facets.quartiles.map((value) => ({
                  value,
                  label: value,
                }))}
                selected={filters.quartiles}
                onChange={(value) => update("quartiles", value)}
              />
              {impactFactorSummary && (
                <PublicationMetricFilter
                  label="Impact factor"
                  helperText="Excludes publications without an Impact factor."
                  summary={impactFactorSummary}
                  value={{
                    min: filters.impactFactorMin,
                    max: filters.impactFactorMax,
                  }}
                  onChange={updateImpactFactor}
                />
              )}
              {citescoreSummary && (
                <PublicationMetricFilter
                  label="CiteScore"
                  helperText="Excludes publications without a CiteScore."
                  summary={citescoreSummary}
                  value={{
                    min: filters.citescoreMin,
                    max: filters.citescoreMax,
                  }}
                  onChange={updateCitescore}
                />
              )}
            </>
          );
        }}
      </CatalogFacetLoader>
      {countPublicationFilters(filters) > 0 && (
        <Button
          type="button"
          variant="link"
          intent="accent"
          onClick={() => onChange(EMPTY_FILTERS)}
        >
          Clear all
        </Button>
      )}
    </div>
  );
}
