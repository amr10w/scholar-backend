import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import PublicationFilterBar from "./PublicationFilterBar";
import { EMPTY_FILTERS } from "./publication.constants";
import type { PublicationFacets } from "./publication.type";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/src/lib/api-client", () => ({ api: { get } }));

const subject = { id: 1, name: "Signals", domainId: 2 };
const allFacets: PublicationFacets = {
  subjects: [subject],
  publishers: ["ACM", "IEEE"],
  publicationTypes: ["Journal", "Magazine"],
  accessModels: ["Hybrid"],
  quartiles: ["Q1", "Q4"],
};

function FilterBar() {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  return (
    <PublicationFilterBar
      filters={filters}
      search=""
      searchPending={false}
      onChange={setFilters}
    />
  );
}

it("shows only the publishers returned for the selected subject and restores them on removal", async () => {
  get.mockImplementation(async (_path, config) => ({
    data: {
      success: true,
      data: {
        ...allFacets,
        publishers: config.params.categoryIds === "1" ? ["IEEE"] : allFacets.publishers,
      },
    },
  }));
  const user = userEvent.setup();
  render(<FilterBar />);

  await user.click(screen.getByRole("button", { name: "Publisher" }));
  expect(await screen.findByRole("checkbox", { name: "ACM" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Subject" }));
  await user.click(screen.getByRole("checkbox", { name: "Signals" }));

  expect(await screen.findByRole("checkbox", { name: "IEEE" })).toBeVisible();
  expect(screen.queryByRole("checkbox", { name: "ACM" })).toBeNull();
  expect(get).toHaveBeenLastCalledWith(
    "/publications/filters",
    expect.objectContaining({ params: expect.objectContaining({ categoryIds: "1" }) }),
  );

  await user.click(screen.getByRole("button", { name: "Remove Signals" }));
  expect(await screen.findByRole("checkbox", { name: "ACM" })).toBeVisible();
});
