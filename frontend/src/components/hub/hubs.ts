// The two umbrellas of the site. Each tab is a plain link to an existing page, so every URL
// keeps working; tabs that live inside one page (Research, Jobs) select it with `?tab=`.

export type HubId = "research" | "industry";

/**
 * Header style for every hub tab:
 * - "card": centred hub title, then a compact info card with the tab's stats (current).
 * - "hero": full-width hero with a big headline and 2x2 stat cards (tried 2026-12-10, kept for later).
 */
export const HUB_HEADER: "card" | "hero" = "card";

export interface HubTab {
  label: string;
  href: string;
  /** For `?tab=` tabs: the value this tab sets. */
  tab?: string;
  /** The tab its page shows when the URL names none. */
  defaultTab?: boolean;
}

export interface Hub {
  title: string;
  description: string;
  /** Hero colour: Research is accent, Industry primary. */
  intent: "primary" | "accent";
  tabs: HubTab[];
}

export const HUBS: Record<HubId, Hub> = {
  research: {
    title: "Research & Discovery Hub",
    intent: "accent",
    description:
      "Explore researchers, academic papers, and real-world projects from institutions worldwide.",
    tabs: [
      {
        label: "Researchers",
        href: "/research?tab=researchers",
        tab: "researchers",
        defaultTab: true,
      },
      { label: "Papers", href: "/research?tab=papers", tab: "papers" },
      {
        label: "Publications",
        href: "/research?tab=publications",
        tab: "publications",
      },
      { label: "Projects", href: "/research?tab=projects", tab: "projects" },
      { label: "Roadmaps", href: "/roadmaps" },
    ],
  },
  industry: {
    title: "Industry & Careers Hub",
    intent: "primary",
    description:
      "Find your next step in engineering and industry: roles and companies, how the semiconductor chain fits together, interview practice, and the open-source tools of the trade.",
    tabs: [
      {
        label: "Career Map",
        href: "/jobs?tab=career-map",
        tab: "career-map",
        defaultTab: true,
      },
      { label: "Companies", href: "/jobs?tab=companies", tab: "companies" },
      { label: "Semiconductor Chain", href: "/semiconductor-chain" },
      { label: "Practice", href: "/practice" },
      { label: "Tools", href: "/tools" },
    ],
  },
};

export const pathOf = (href: string) => href.split("?")[0]!;

export const isUnder = (pathname: string, path: string) =>
  path === "/"
    ? pathname === "/"
    : pathname === path || pathname.startsWith(`${path}/`);

/** A `?tab=` tab is active only on its own page and tab; a page tab on any page under it. */
export const isTabActive = (
  t: HubTab,
  pathname: string,
  tabParam: string | null | undefined,
) =>
  t.tab
    ? pathname === pathOf(t.href) &&
      (tabParam ? tabParam === t.tab : !!t.defaultTab)
    : isUnder(pathname, t.href);

/** The hub a page belongs to, for highlighting the navbar. */
export const hubOf = (pathname: string): HubId | undefined =>
  (Object.keys(HUBS) as HubId[]).find((id) =>
    HUBS[id].tabs.some((t) => isUnder(pathname, pathOf(t.href))),
  );
