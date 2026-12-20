import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import SearchableFacet from "./SearchableFacet";

const TOPIC_OPTIONS = [
  { value: "food", label: "Food Science" },
  { value: "nlp", label: "NLP" },
];

function UniversityFilter() {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <SearchableFacet
      label="Universities"
      options={[
        { value: "cairo", label: "Cairo University" },
        { value: "ain", label: "Ain Shams University" },
      ]}
      selected={selected}
      onChange={setSelected}
    />
  );
}

describe("SearchableFacet", () => {
  it("keeps selections visible while searching and allows removal while collapsed", async () => {
    const user = userEvent.setup();
    render(<UniversityFilter />);
    await user.click(screen.getByRole("button", { name: "Universities" }));
    await user.click(
      screen.getByRole("checkbox", { name: "Cairo University" }),
    );
    await user.type(
      screen.getByRole("searchbox", { name: "Search universities" }),
      "AIN",
    );
    expect(
      screen.queryByRole("checkbox", { name: "Cairo University" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Remove Cairo University" }),
    ).toBeVisible();
    await user.click(
      screen.getByRole("checkbox", { name: "Ain Shams University" }),
    );
    await user.click(screen.getByRole("button", { name: /^Universities\s*2 selected$/ }));
    expect(
      screen.getByRole("button", { name: "Remove Ain Shams University" }),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Remove Cairo University" }),
    );
    expect(
      screen.queryByRole("button", { name: "Remove Cairo University" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Remove Ain Shams University" }),
    ).toHaveFocus();
  });

  it("keeps the accordion header and shows a content skeleton while loading", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <SearchableFacet
        label="Topics"
        options={TOPIC_OPTIONS}
        selected={[]}
        loading
        onChange={() => {}}
      />,
    );

    expect(screen.getByRole("button", { name: "Topics" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Topics" }));
    expect(screen.getByText("Loading options…")).toBeInTheDocument();
    expect(
      screen.queryByRole("checkbox", { name: "Food Science" }),
    ).toBeNull();

    rerender(
      <SearchableFacet
        label="Topics"
        options={TOPIC_OPTIONS}
        selected={[]}
        loading={false}
        onChange={() => {}}
      />,
    );
    expect(
      screen.getByRole("checkbox", { name: "Food Science" }),
    ).toBeVisible();
    expect(screen.queryByText("Loading options…")).toBeNull();
  });
});
