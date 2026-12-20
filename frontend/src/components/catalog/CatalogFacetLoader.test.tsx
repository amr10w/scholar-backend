import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { apiGet } = vi.hoisted(() => ({ apiGet: vi.fn() }));

vi.mock("@/src/lib/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/src/lib/api-client")>();
  return {
    ...actual,
    api: { ...actual.api, get: apiGet },
  };
});

import CatalogFacetLoader from "./CatalogFacetLoader";

function FacetHarness({ filters }: { filters: { topics?: string[]; universities?: string[] } }) {
  return (
    <CatalogFacetLoader<string[]> catalog="researchers" filters={filters}>
      {(facets) => <p>{facets.join(", ")}</p>}
    </CatalogFacetLoader>
  );
}

describe("CatalogFacetLoader", () => {
  beforeEach(() => {
    apiGet.mockReset();
  });

  it("shows a skeleton while reloading instead of stale filter options", async () => {
    let resolveSecond!: (value: {
      data: { success: boolean; data: string[] };
    }) => void;

    apiGet
      .mockResolvedValueOnce({
        data: { success: true, data: ["Food Science"] },
      })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = resolve;
          }),
      );

    const { rerender } = render(
      <FacetHarness filters={{ topics: ["Food Science"] }} />,
    );

    expect(await screen.findByText("Food Science")).toBeInTheDocument();
    expect(apiGet).toHaveBeenCalledWith(
      "/researchers/filters",
      expect.objectContaining({
        params: { topics: ["Food Science"] },
        paramsSerializer: { indexes: null },
      }),
    );

    rerender(
      <FacetHarness
        filters={{ topics: ["Food Science"], universities: ["Mansoura"] }}
      />,
    );

    await waitFor(() => expect(apiGet).toHaveBeenCalledTimes(2));
    expect(apiGet).toHaveBeenLastCalledWith(
      "/researchers/filters",
      expect.objectContaining({
        params: {
          topics: ["Food Science"],
          universities: ["Mansoura"],
        },
      }),
    );
    // Previous options are hidden behind the loading skeleton.
    expect(screen.getByText("Loading filters…")).toBeInTheDocument();
    expect(screen.queryByText("Food Science")).toBeNull();

    await act(async () => {
      resolveSecond({
        data: { success: true, data: ["Food Science", "Mansoura"] },
      });
    });
    expect(
      await screen.findByText("Food Science, Mansoura"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Loading filters…")).toBeNull();
  });
});
