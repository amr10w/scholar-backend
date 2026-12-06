import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useCatalogFacets } from "./CatalogFacetLoader";

describe("catalog facets", () => {
  it("hides old options and ignores a response after its selections change", async () => {
    const initial = Promise.resolve(["France", "Egypt"]);
    const old = Promise.withResolvers<string[]>();
    const current = Promise.withResolvers<string[]>();
    const load = vi.fn<(key: string, signal: AbortSignal) => Promise<string[]>>((key) => {
      if (key === "all") return initial;
      return key === "old" ? old.promise : current.promise;
    });
    const { result, rerender } = renderHook(
      ({ key }) => useCatalogFacets(key, (signal) => load(key, signal)),
      { initialProps: { key: "all" } },
    );

    await waitFor(() => expect(result.current.data).toEqual(["France", "Egypt"]));
    rerender({ key: "old" });
    expect(result.current.data).toBeUndefined();
    expect(result.current.loading).toBe(true);
    rerender({ key: "current" });
    expect(load.mock.calls[1][1].aborted).toBe(true);

    await act(async () => current.resolve(["Egypt"]));
    await act(async () => old.resolve(["France"]));
    expect(result.current.data).toEqual(["Egypt"]);
  });
});
