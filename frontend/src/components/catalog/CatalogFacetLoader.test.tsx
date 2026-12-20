import { render, screen, waitFor } from "@testing-library/react";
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

  it("reloads filter options when active filters change and passes them to the API", async () => {
    apiGet.mockImplementation(async (_url: string, config: { params?: { topics?: string[]; universities?: string[] } }) => ({
      data: {
        success: true,
        data: [
          ...(config.params?.topics ?? ["All topics"]),
          ...(config.params?.universities ?? ["All universities"]),
        ],
      },
    }));

    const { rerender } = render(
      <FacetHarness filters={{ topics: ["Food Science"] }} />,
    );

    expect(await screen.findByText(/Food Science/)).toBeInTheDocument();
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
    expect(
      await screen.findByText(/Food Science, Mansoura/),
    ).toBeInTheDocument();
  });
});
