"use client";

import { useEffect, useState, type ReactNode } from "react";
import Button from "@/src/components/ui/Button/Button";
import { api, type ApiResponse } from "@/src/lib/api-client";

export type CatalogFacetParams = Record<
  string,
  string | number | string[] | undefined
>;

type FacetLoadResult<T> = { facets: T } | { error: true };

function FacetOptionsSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex flex-col gap-2"
    >
      <span className="sr-only">Loading filters…</span>
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className="h-10 rounded-xl border border-neutral-500/40 bg-overlay/5 motion-safe:animate-pulse"
        />
      ))}
    </div>
  );
}

export default function CatalogFacetLoader<
  T,
  F = CatalogFacetParams,
>({
  catalog,
  load,
  filters,
  children,
}: {
  catalog: "jobs" | "researchers" | "projects" | "publications";
  load?: (signal: AbortSignal, filters: F) => Promise<T>;
  /** Active catalog filters; changing them reloads the available options. */
  filters?: F;
  children: (facets: T) => ReactNode;
}) {
  const [state, setState] = useState<{
    key: string;
    result: FacetLoadResult<T>;
  }>();
  const [attempt, setAttempt] = useState(0);
  const filtersKey = JSON.stringify(filters ?? null);
  const requestKey = JSON.stringify([filtersKey, attempt]);

  useEffect(() => {
    const controller = new AbortController();
    const requestFilters = JSON.parse(filtersKey) as F | null;
    const request = load
      ? load(controller.signal, requestFilters as F)
      : api
          .get<ApiResponse<T>>(`/${catalog}/filters`, {
            params:
              (requestFilters as Record<string, unknown> | null) ?? undefined,
            paramsSerializer: { indexes: null },
            signal: controller.signal,
          })
          .then(({ data }) => data.data);
    request
      .then((facets) => {
        if (!controller.signal.aborted) {
          setState({ key: requestKey, result: { facets } });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ key: requestKey, result: { error: true } });
        }
      });
    return () => controller.abort();
  }, [catalog, load, filtersKey, requestKey]);

  const result = state?.key === requestKey ? state.result : undefined;

  if (!result) return <FacetOptionsSkeleton />;
  if ("facets" in result) return children(result.facets);

  return (
    <div className="text-sm text-neutral-200">
      <p>Couldn’t load filter options.</p>
      <Button
        type="button"
        variant="link"
        intent="accent"
        onClick={() => setAttempt((value) => value + 1)}
      >
        Try again
      </Button>
    </div>
  );
}
