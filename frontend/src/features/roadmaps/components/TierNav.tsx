import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import { ROADMAPS_PATH, roadmapHref, tierHref } from "../roadmaps.data";
import type { Roadmap, Tier } from "../roadmaps.type";

/** Breadcrumb plus a scrollable strip of every tier, current one highlighted. */
export const TierBreadcrumb = ({ roadmap, tier }: { roadmap: Roadmap; tier: Tier }) => (
  <nav aria-label="Breadcrumb" className="flex flex-col gap-4">
    <ol className="flex flex-wrap items-center gap-1.5 font-secondary text-xs text-neutral-200">
      <li>
        <Link href={ROADMAPS_PATH} className="hover:text-neutral-50">Roadmaps</Link>
      </li>
      <ChevronRight aria-hidden className="size-3" />
      <li>
        <Link href={roadmapHref(roadmap.slug)} className="hover:text-neutral-50">{roadmap.title}</Link>
      </li>
      <ChevronRight aria-hidden className="size-3" />
      <li aria-current="page" className="text-neutral-50">Tier {tier.number}</li>
    </ol>
    {roadmap.tiers.length > 1 && (
      <ol className="flex gap-1.5 overflow-x-auto pb-1">
        {roadmap.tiers.map((t) => {
          const current = t.slug === tier.slug;
          return (
            <li key={t.slug} className="shrink-0">
              <Link
                href={tierHref(roadmap.slug, t.slug)}
                aria-current={current ? "step" : undefined}
                title={t.title}
                className={`flex size-9 items-center justify-center rounded-full border font-main text-sm transition-colors ${
                  current
                    ? "border-accent-300 bg-accent-400/20 text-accent-100"
                    : "border-neutral-600 text-neutral-200 hover:border-neutral-400 hover:text-neutral-50"
                }`}
              >
                {t.number}
              </Link>
            </li>
          );
        })}
      </ol>
    )}
  </nav>
);

export const TierPager = ({ roadmap, prev, next }: { roadmap: Roadmap; prev?: Tier; next?: Tier }) =>
  prev || next ? (
    <nav aria-label="Tiers" className="grid gap-4 border-t border-neutral-700 pt-8 sm:grid-cols-2">
      {prev ? (
        <Link href={tierHref(roadmap.slug, prev.slug)} className="group flex flex-col gap-1 rounded-2xl border border-neutral-600 p-4 hover:border-neutral-400">
          <span className="flex items-center gap-1.5 font-secondary text-xs text-neutral-200">
            <ArrowLeft aria-hidden className="size-3.5 transition-transform group-hover:-translate-x-0.5" /> Tier {prev.number}
          </span>
          <span className="font-main text-base text-neutral-50">{prev.title}</span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link href={tierHref(roadmap.slug, next.slug)} className="group flex flex-col items-end gap-1 rounded-2xl border border-neutral-600 p-4 text-right hover:border-neutral-400">
          <span className="flex items-center gap-1.5 font-secondary text-xs text-neutral-200">
            Tier {next.number} <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
          <span className="font-main text-base text-neutral-50">{next.title}</span>
        </Link>
      )}
    </nav>
  ) : null;
