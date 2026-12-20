"use client";

import { useEffect, useState, type ReactNode } from "react";
import Button from "@/src/components/ui/Button/Button";
import { api, type ApiResponse } from "@/src/lib/api-client";

export type CatalogFacetParams = Record<
  string,
  string | number | string[] | undefined
>;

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
  const [result, setResult] = useState<{ facets: T } | { error: true }>();
  const [attempt, setAttempt] = useState(0);
  const filtersKey = JSON.stringify(filters ?? null);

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
        if (!controller.signal.aborted) setResult({ facets });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ error: true });
      });
    return () => controller.abort();
  }, [catalog, load, filtersKey, attempt]);

  if (!result)
    return (
      <p role="status" className="text-sm text-neutral-300">
        Loading filters…
      </p>
    );
  if ("facets" in result) return children(result.facets);

  return (
    <div className="text-sm text-neutral-200">
      <p>Couldn’t load filter options.</p>
      <Button
        type="button"
        variant="link"
        intent="accent"
        onClick={() => {
          setResult(undefined);
          setAttempt((value) => value + 1);
        }}
      >
        Try again
      </Button>
    </div>
  );
}
