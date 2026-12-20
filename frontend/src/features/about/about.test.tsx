import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Footer from "@/src/components/Footer";
import AboutTabs, { resolveMissionTab } from "./AboutTabs";
import JoinUs from "./JoinUs";
import MeetOurTeam from "./MeetOurTeam";
import type { TeamsData } from "./about.type";

const teams: TeamsData = {
  stats: { totalTeams: 2, totalMembers: 2 },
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
          linkedinUrl: "linkedin.com/in/amr-wahidi",
          githubUrl: "https://github.com/amr10w",
          university: "Ain Shams University",
          department: "Computer and Systems Engineering",
          graduationYear: 2026,
        },
      ],
    },
    {
      key: "DATA_ANALYTICS",
      name: "Data Analytics Team",
      membersCount: 1,
      members: [
        {
          id: 2,
          name: "Hadeer Ghoneim",
          role: "AI Engineer",
          linkedinUrl: null,
        },
      ],
    },
  ],
};

describe("Mission page tabs", () => {
  it("resolves the tab query parameter and falls back to About us", () => {
    expect(resolveMissionTab(undefined)).toBe("about");
    expect(resolveMissionTab("team")).toBe("team");
    expect(resolveMissionTab("our-team")).toBe("team");
    expect(resolveMissionTab("contact")).toBe("contact");
    expect(resolveMissionTab(["contact-us"])).toBe("contact");
  });

  it("renders the three tabs and marks the active one", () => {
    render(<AboutTabs activeTab="team" />);

    expect(screen.getByRole("link", { name: "About us" })).toHaveAttribute(
      "href",
      "/about?tab=about",
    );
    expect(screen.getByRole("link", { name: "Our team" })).toHaveAttribute(
      "href",
      "/about?tab=team",
    );
    expect(screen.getByRole("link", { name: "Our team" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Contact us" })).toHaveAttribute(
      "href",
      "/about?tab=contact",
    );
  });
});

describe("Team and Join Us blocks", () => {
  it("renders team members grouped by their team category", () => {
    render(<MeetOurTeam teams={teams} />);

    expect(screen.getByText("Software Engineering Team")).toBeInTheDocument();
    expect(screen.getByText("Data Analytics Team")).toBeInTheDocument();
    expect(screen.getByText("Amr Wahidi")).toBeInTheDocument();
    expect(screen.getByText("Hadeer Ghoneim")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Join the Team/i }),
    ).toHaveAttribute("href", "/about?tab=team#join-us");
  });

  it("renders the Join Us block with the join-us anchor and contact link", () => {
    render(<JoinUs />);

    expect(document.getElementById("join-us")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Join Us/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Contact Us/i })).toHaveAttribute(
      "href",
      "/about?tab=contact#contact",
    );
  });

  it("points the footer Contact Us and Join Us links to their blocks", () => {
    render(<Footer />);

    expect(screen.getByRole("link", { name: "Contact Us" })).toHaveAttribute(
      "href",
      "/about?tab=contact#contact",
    );
    expect(screen.getByRole("link", { name: "Join Us" })).toHaveAttribute(
      "href",
      "/about?tab=team#join-us",
    );
  });
});
