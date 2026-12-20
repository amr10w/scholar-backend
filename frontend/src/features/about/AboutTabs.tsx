import Link from "next/link";
import type { MissionTab } from "./about.type";

interface MissionTabItem {
  id: MissionTab;
  label: string;
  href: string;
}

export const MISSION_TABS: MissionTabItem[] = [
  { id: "about", label: "About us", href: "/about?tab=about" },
  { id: "team", label: "Our team", href: "/about?tab=team" },
  { id: "contact", label: "Contact us", href: "/about?tab=contact" },
];

export function resolveMissionTab(
  value?: string | string[] | null,
): MissionTab {
  const tab = Array.isArray(value) ? value[0] : value;

  switch (tab?.toLowerCase()) {
    case "team":
    case "our-team":
    case "our_team":
      return "team";
    case "contact":
    case "contact-us":
    case "contact_us":
      return "contact";
    default:
      return "about";
  }
}

export default function AboutTabs({ activeTab }: { activeTab: MissionTab }) {
  return (
    <nav
      aria-label="Mission sections"
      className="relative z-10 flex w-full items-center justify-center gap-2 overflow-x-auto pb-1"
    >
      {MISSION_TABS.map((tab) => {
        const active = tab.id === activeTab;

        return (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-xl px-5 py-2.5 text-base font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-200 sm:px-6 ${
              active
                ? "bg-accent-700/30 text-accent-200"
                : "text-neutral-200 hover:bg-overlay/5 hover:text-neutral-50"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
