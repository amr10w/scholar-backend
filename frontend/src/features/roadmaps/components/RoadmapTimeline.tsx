import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { tierHref } from "../roadmaps.data";
import { universities } from "../roadmaps.logic";
import type { Roadmap } from "../roadmaps.type";

const PREVIEW = 7;

/** Vertical stepper: one node per tier, each linking to its explorer page. */
const RoadmapTimeline = ({ roadmap }: { roadmap: Roadmap }) => (
  <ol className="relative flex flex-col gap-5">
    <span aria-hidden className="absolute top-6 bottom-6 left-5 w-px bg-linear-to-b from-accent-300/70 via-primary-400/50 to-neutral-700 sm:left-6" />
    {roadmap.tiers.map((t) => {
      const unis = universities(t.courses).length;
      return (
        <li key={t.slug} className="relative flex gap-4 sm:gap-6">
          <span className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border border-accent-300/70 bg-neutral-900 font-main text-sm text-accent-100 sm:size-12 sm:text-base">
            {t.number}
          </span>
          <Link
            href={tierHref(roadmap.slug, t.slug)}
            className="group flex min-w-0 flex-1 flex-col gap-3 rounded-2xl border border-neutral-600 bg-neutral-800/40 p-5 transition-colors hover:border-accent-300/70 hover:bg-neutral-800/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-secondary text-xs uppercase tracking-eyebrow text-accent-300">Tier {t.number}</p>
                <h3 className="mt-1 font-main text-xl tracking-normal text-neutral-50 sm:text-2xl">{t.title}</h3>
              </div>
              <ArrowRight aria-hidden className="mt-1 size-5 shrink-0 text-neutral-300 transition-transform group-hover:translate-x-1 group-hover:text-accent-200" />
            </div>
            <p className="font-secondary text-sm text-neutral-100">
              {t.courses.length} {t.courses.length === 1 ? "course" : "courses"} · {unis} {unis === 1 ? "university" : "universities"} · {t.topics.length} topics
            </p>
            <ul className="flex flex-wrap gap-1.5">
              {t.topics.slice(0, PREVIEW).map((topic) => (
                <li key={topic} className="rounded-md bg-neutral-700/60 px-2 py-0.5 font-secondary text-xs text-neutral-100">
                  {topic}
                </li>
              ))}
              {t.topics.length > PREVIEW && (
                <li className="px-1 py-0.5 font-secondary text-xs text-neutral-300">+{t.topics.length - PREVIEW} more</li>
              )}
            </ul>
          </Link>
        </li>
      );
    })}
  </ol>
);

export default RoadmapTimeline;
