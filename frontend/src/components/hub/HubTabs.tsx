"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { HUBS, isTabActive, type HubId } from "./hubs";

const tabClass = (active: boolean) =>
  `shrink-0 rounded-xl px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-200 sm:px-6 sm:text-base ${
    active
      ? "bg-accent-700/30 text-accent-200"
      : "text-neutral-200 hover:bg-overlay/5 hover:text-neutral-50"
  }`;

const TabsView = ({
  hub,
  tabParam,
}: {
  hub: HubId;
  tabParam: string | null | undefined;
}) => {
  const pathname = usePathname() || "/";
  return (
    <nav
      aria-label={`${HUBS[hub].title} sections`}
      className="relative z-10 flex w-full items-center gap-2 overflow-x-auto pb-1"
    >
      {HUBS[hub].tabs.map((t) => {
        const active = isTabActive(t, pathname, tabParam);
        return (
          <Link
            key={t.href}
            href={t.href}
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={tabClass(active)}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
};

// Reading the query needs a Suspense boundary so static pages can still prerender the tabs.
const TabAware = ({ hub }: { hub: HubId }) => (
  <TabsView hub={hub} tabParam={useSearchParams()?.get("tab")} />
);

export default function HubTabs({ hub }: { hub: HubId }) {
  return (
    <Suspense fallback={<TabsView hub={hub} tabParam={undefined} />}>
      <TabAware hub={hub} />
    </Suspense>
  );
}
