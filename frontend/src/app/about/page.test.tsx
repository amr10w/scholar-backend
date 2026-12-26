import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";

const { fetchTeams } = vi.hoisted(() => ({ fetchTeams: vi.fn() }));

vi.mock("next/server", () => ({
  connection: vi.fn(async () => {}),
}));

vi.mock("@/src/features/about/about.api", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/src/features/about/about.api")>();
  return { ...actual, fetchTeams };
});

vi.mock("@lottiefiles/dotlottie-react", () => ({
  DotLottieReact: () => <div data-testid="lottie" />,
}));

import MissionPage from "./page";

const teams = {
  stats: { totalTeams: 1, totalMembers: 1 },
  teams: [
    {
      key: "SOFTWARE_ENGINEERING",
      name: "Software Engineering Team",
      membersCount: 1,
      members: [
        {
          id: 1,
          name: "Amr Wahidi",
          role: "Software Developer",
          linkedinUrl: null,
        },
      ],
    },
  ],
};

async function renderPage(tab?: string) {
  const element = (await MissionPage({
    searchParams: Promise.resolve(tab ? { tab } : {}),
  })) as ReactElement;
  return render(element);
}

beforeEach(() => {
  fetchTeams.mockReset();
  fetchTeams.mockResolvedValue(teams);
});

describe("/about Mission page", () => {
  it("shows the existing About us content on the default tab", async () => {
    await renderPage();

    expect(
      screen.getByRole("heading", { name: /Inside the Nexus Collective/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /What We're Building/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Why Nexus Matters/i }),
    ).toBeInTheDocument();
    expect(document.getElementById("join-us")).not.toBeInTheDocument();
    expect(document.getElementById("contact")).not.toBeInTheDocument();
    expect(fetchTeams).not.toHaveBeenCalled();
  });

  it("shows database teams grouped by category and Join Us on the team tab", async () => {
    await renderPage("team");

    expect(fetchTeams).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("heading", { name: /Inside the Nexus Collective/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("Software Engineering Team")).toBeInTheDocument();
    expect(screen.getByText("Amr Wahidi")).toBeInTheDocument();
    expect(document.getElementById("join-us")).toBeInTheDocument();
    expect(document.getElementById("contact")).not.toBeInTheDocument();
  });

  it("shows Contact Us on the contact tab without loading teams", async () => {
    await renderPage("contact");

    expect(
      screen.getByRole("heading", { name: /Inside the Nexus Collective/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Start a Conversation/i }),
    ).toBeInTheDocument();
    expect(document.getElementById("contact")).toBeInTheDocument();
    expect(document.getElementById("join-us")).not.toBeInTheDocument();
    expect(fetchTeams).not.toHaveBeenCalled();
  });
});
