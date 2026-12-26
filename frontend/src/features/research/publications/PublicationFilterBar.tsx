"use client";

import CatalogFacetLoader from "@/src/components/catalog/CatalogFacetLoader";
import FacetOptionsSkeleton from "@/src/components/ui/FacetOptionsSkeleton/FacetOptionsSkeleton";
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
  EMPTY_PUBLICATION_SEARCH,
  PUBLISHER_LABELS,
} from "./publication.constants";
import { parseMetricFacetSummary } from "./metricRange.utils";
import PublicationMetricFilter from "./PublicationMetricFilter";
import type {
  MetricRange,
  PublicationFacets,
  PublicationFilters,
  PublicationSearch,
} from "./publication.type";

interface PublicationFilterBarProps {
  filters: PublicationFilters;
  /** Debounced search terms used to narrow the available facet options. */
  search?: PublicationSearch;
  onChange: (filters: PublicationFilters) => void;
}

interface FacetProps<T extends string | number> {
  label: string;
  options: { value: T; label: string; hint?: string }[];
  selected: T[];
  loading?: boolean;
  onChange: (values: T[]) => void;
}

function Facet<T extends string | number>({
  label,
  options,
  selected,
  loading = false,
  onChange,
}: FacetProps<T>) {
  return (
    <FilterAccordion
      label={label}
      activeCount={selected.length}
      onClear={() => onChange([])}
    >
      {loading ? (
        <FacetOptionsSkeleton />
      ) : options.length ? (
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
  search = EMPTY_PUBLICATION_SEARCH,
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
        {(facets, { loading }) => {
          const impactFactorSummary = parseMetricFacetSummary(
            facets?.impactFactor,
          );
          const citescoreSummary = parseMetricFacetSummary(
            facets?.citescore,
          );

          return (
            <>
              <SearchableFacet
                label="Subject"
                loading={loading}
                options={(facets?.subjects ?? []).map((subject) => ({
                  value: subject.id,
                  label: subject.name,
                  hint: subject.domain?.name,
                }))}
                selected={filters.categoryIds}
                onChange={(value) => update("categoryIds", value)}
              />
              <Facet
                label="Publication type"
                loading={loading}
                options={(facets?.publicationTypes ?? []).map((value) => ({
                  value,
                  label: value,
                }))}
                selected={filters.publicationTypes}
                onChange={(value) => update("publicationTypes", value)}
              />
              <Facet
                label="Access model"
                loading={loading}
                options={labeledOptions(
                  facets?.accessModels ?? [],
                  ACCESS_TYPE_LABELS,
                )}
                selected={filters.accessModels}
                onChange={(value) => update("accessModels", value)}
              />
              <SearchableFacet
                label="Publisher"
                loading={loading}
                options={labeledOptions(
                  facets?.publishers ?? [],
                  PUBLISHER_LABELS,
                )}
                selected={filters.publishers}
                onChange={(value) => update("publishers", value)}
              />
              <Facet
                label="Latest quartile"
                loading={loading}
                options={(facets?.quartiles ?? []).map((value) => ({
                  value,
                  label: value,
                }))}
                selected={filters.quartiles}
                onChange={(value) => update("quartiles", value)}
              />
              {impactFactorSummary && (
                <PublicationMetricFilter
                  label="Impact factor"
                  loading={loading}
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
                  loading={loading}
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
