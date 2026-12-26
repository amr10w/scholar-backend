import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ResearcherCard from "./ResearcherCard";
import type { ResearcherSummary } from "./researcher.type";

const FULL: ResearcherSummary = {
  id: 2,
  name: "Dr. Sarah El-Ghandour",
  initials: "SE",
  position: "Associate Professor of AI, School of Sciences",
  university: "American University in Cairo",
  universityAbbr: "AUC",
  bio: "Specializing in Natural Language Processing for Arabic dialects.",
  stats: { publications: 89, citations: 3200, hIndex: 28 },
  tags: ["NLP", "Machine Learning", "Arabic", "Speech"],
};

const MINIMAL: ResearcherSummary = { id: 3, name: "Omar Morsi", initials: "OM", tags: [] };

describe("ResearcherCard", () => {
  it("renders every row when data is complete", () => {
    render(<ResearcherCard researcher={FULL} onViewProfile={() => {}} />);
    const card = screen.getByRole("article", { name: FULL.name });

    const logo = card.querySelector("img");
    expect(logo).not.toBeNull();
    expect(logo).toHaveAttribute("src", expect.stringContaining("auc"));
    expect(within(card).queryByText("SE")).toBeNull();
    expect(within(card).queryByText("AUC")).toBeNull();
    const heading = within(card).getByRole("heading", { name: FULL.name });
    expect(heading).toBeInTheDocument();
    expect(heading).not.toHaveClass("min-h-18", "line-clamp-3");
    expect(within(card).getByText(FULL.university!)).toBeInTheDocument();
    expect(
      within(card).getByText(`${FULL.position!} · ${FULL.bio!}`),
    ).toHaveClass("line-clamp-2");

    const metrics = within(card).getByRole("list", { name: "Research metrics" });
    expect(within(metrics).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "3.2k Citations",
      "28 h-index",
      "89 Pubs",
    ]);
    expect(within(metrics).getByText("3.2k")).toHaveClass("text-2xl");
    expect(within(metrics).getByText("28")).toBeInTheDocument();
  });

  it("shows at most three compact topic chips", () => {
    render(<ResearcherCard researcher={FULL} onViewProfile={() => {}} />);
    const topics = screen.getByRole("list", { name: "Research topics" });
    expect(within(topics).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "NLP",
      "Machine Learning",
      "Arabic",
    ]);
    expect(within(topics).getByText("NLP")).toHaveClass("text-xs", "px-2", "py-0.5");
  });

  it("omits optional rows entirely instead of rendering placeholders", () => {
    render(<ResearcherCard researcher={MINIMAL} onViewProfile={() => {}} />);
    const card = screen.getByRole("article", { name: "Omar Morsi" });

    expect(screen.queryByRole("list", { name: "Research metrics" })).toBeNull();
    expect(screen.queryByRole("list", { name: "Research topics" })).toBeNull();
    expect(screen.queryByLabelText("University")).toBeNull();
    expect(screen.queryByLabelText("Institution")).toBeNull();
    expect(within(card).queryByRole("img")).toBeNull();
    expect(within(card).getByText("OM")).toBeInTheDocument();
    expect(card.textContent).not.toMatch(/N\/A|undefined|null/);
    // avatar, name, bookmark and the button are all that remain
    expect(within(card).getByRole("button", { name: "View Profile" })).toBeInTheDocument();
  });

  it("toggles the bookmark between outline and filled", async () => {
    const user = userEvent.setup();
    render(<ResearcherCard researcher={FULL} onViewProfile={() => {}} />);

    const save = screen.getByRole("button", { name: `Save ${FULL.name}` });
    expect(save).toHaveAttribute("aria-pressed", "false");
    expect(save.querySelector("svg")).toHaveAttribute("fill", "none");

    await user.click(save);
    const saved = screen.getByRole("button", { name: `Remove ${FULL.name} from saved` });
    expect(saved).toHaveAttribute("aria-pressed", "true");
    expect(saved.querySelector("svg")).toHaveAttribute("fill", "currentColor");

    await user.click(saved);
    expect(screen.getByRole("button", { name: `Save ${FULL.name}` })).toBeInTheDocument();
  });

  it("starts bookmarked when the record says so", () => {
    render(<ResearcherCard researcher={{ ...FULL, bookmarked: true }} onViewProfile={() => {}} />);
    expect(screen.getByRole("button", { pressed: true })).toBeInTheDocument();
  });

  it("renders partial metrics when only DB citations are present", () => {
    render(
      <ResearcherCard
        researcher={{ ...MINIMAL, stats: { citations: 5923 } }}
        onViewProfile={() => {}}
      />,
    );
    const metrics = screen.getByRole("list", { name: "Research metrics" });
    expect(within(metrics).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "5.9k Citations",
    ]);
  });

  it("calls onViewProfile with the researcher id", async () => {
    const user = userEvent.setup();
    const onViewProfile = vi.fn();
    render(<ResearcherCard researcher={FULL} onViewProfile={onViewProfile} />);

    await user.click(screen.getByRole("button", { name: "View Profile" }));
    expect(onViewProfile).toHaveBeenCalledWith(2);
  });
});
