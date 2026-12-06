"use client";

import { useEffect, useEffectEvent, useState } from "react";
import Button from "@/src/components/ui/Button/Button";

export function useCatalogFacets<T>(
  requestKey: string,
  load: (signal: AbortSignal) => Promise<T>,
  enabled = true,
) {
  const [result, setResult] = useState<
    { key: string; attempt: number } & ({ data: T } | { error: true })
  >();
  const [attempt, setAttempt] = useState(0);
  const loadFacets = useEffectEvent(load);

  useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();
    async function refresh() {
      try {
        const data = await loadFacets(controller.signal);
        if (!controller.signal.aborted) {
          setResult({ key: requestKey, attempt, data });
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({ key: requestKey, attempt, error: true });
        }
      }
    }

    void refresh();
    return () => controller.abort();
  }, [requestKey, attempt, enabled]);

  const current =
    enabled && result?.key === requestKey && result.attempt === attempt
      ? result
      : undefined;
  return {
    data: current && "data" in current ? current.data : undefined,
    loading: !current,
    error: Boolean(current && "error" in current),
    retry: () => setAttempt((value) => value + 1),
  };
}

export function CatalogFacetStatus({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: boolean;
  retry: () => void;
}) {
  if (loading)
    return (
      <p role="status" className="text-sm text-neutral-300">
        Loading filters…
      </p>
    );
  if (!error) return null;

  return (
    <div className="text-sm text-neutral-200">
      <p>Couldn’t load filter options.</p>
      <Button
        type="button"
        variant="link"
        intent="accent"
        onClick={retry}
      >
        Try again
      </Button>
    </div>
  );
}
