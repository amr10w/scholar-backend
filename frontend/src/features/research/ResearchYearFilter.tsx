"use client";

import { useCatalogFacets } from "@/src/components/catalog/CatalogFacetLoader";
import FilterAccordion from "@/src/components/ui/FilterAccordion/FilterAccordion";
import RangeField from "@/src/components/ui/RangeField/RangeField";
import ResearchYearHistogram from "./ResearchYearHistogram";
import {
  fetchResearchYears,
  type ResearchYearParams,
  type YearCatalog,
  type YearRange,
} from "./researchYears.api";

interface ResearchYearFilterProps {
  catalog: YearCatalog;
  value: YearRange;
  onChange: (range: YearRange) => void;
  params?: ResearchYearParams;
  pending?: boolean;
}

export default function ResearchYearFilter({
  catalog,
  value,
  onChange,
  params,
  pending = false,
}: ResearchYearFilterProps) {
  const { data, error, retry } = useCatalogFacets(
    JSON.stringify([catalog, params]),
    (signal) => fetchResearchYears(catalog, signal, params),
    !pending,
  );
  const { years, counts = [] } = data ?? {};
  const rangeYears = years && value
    ? [...new Set([...years, value.fromYear, value.toYear])].sort((a, b) => a - b)
    : years;
  const last = (rangeYears?.length ?? 0) - 1;
  const min = value ? (rangeYears?.indexOf(value.fromYear) ?? 0) : 0;
  const max = value ? (rangeYears?.indexOf(value.toYear) ?? last) : last;

  return (
    <FilterAccordion
      label="Year"
      activeCount={value ? 1 : 0}
      onClear={() => onChange(null)}
    >
      {error ? (
        <div className="text-sm text-neutral-200">
          <p>Couldn’t load years.</p>
          <button
            type="button"
            className="text-accent-300 underline"
            onClick={retry}
          >
            Try again
          </button>
        </div>
      ) : !years ? (
        <p role="status" className="text-sm text-neutral-200">
          Loading years…
        </p>
      ) : years.length === 0 || !rangeYears ? (
        <p className="text-sm text-neutral-200">No years available.</p>
      ) : (
        <>
          <ResearchYearHistogram
            counts={counts}
            range={value}
            catalog={catalog}
          />
          {rangeYears.length === 1 ? (
            <p className="text-sm text-neutral-200">
              Only {years[0]} is available.
            </p>
          ) : (
            <RangeField
              label={catalog === "papers" ? "Publication year" : "Project year"}
              showLabel={false}
              bound={{ min: 0, max: last }}
              value={{ min, max }}
              step={1}
              formatValue={(index) => String(rangeYears[index])}
              onChange={({ min = 0, max = last }) => {
                const range =
                  min === 0 && max === last
                    ? null
                    : { fromYear: rangeYears[min], toYear: rangeYears[max] };
                if (
                  range?.fromYear !== value?.fromYear ||
                  range?.toYear !== value?.toYear
                ) {
                  onChange(range);
                }
              }}
            />
          )}
        </>
      )}
    </FilterAccordion>
  );
}
