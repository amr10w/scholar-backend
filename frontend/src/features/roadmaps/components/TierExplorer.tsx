"use client";

import { useState } from "react";
import { Grid3x3, LayoutGrid, RotateCcw, SearchX } from "lucide-react";
import { Input } from "@/src/components/ui/InputField/Input";
import Select from "@/src/components/ui/Select/Select";
import {
  EMPTY_COURSE_FILTERS,
  type CourseFilters,
  courseKey,
  filterCourses,
  shortTerm,
  shortUniversity,
  topicCoverage,
  universities,
} from "../roadmaps.logic";
import { EYEBROW, PANEL, pill } from "../roadmaps.style";
import type { Tier } from "../roadmaps.type";
import CourseCard from "./CourseCard";

type View = "courses" | "coverage";

const VIEWS: { id: View; label: string; icon: typeof Grid3x3 }[] = [
  { id: "courses", label: "Courses", icon: LayoutGrid },
  { id: "coverage", label: "Topic coverage", icon: Grid3x3 },
];

const TierExplorer = ({ tier }: { tier: Tier }) => {
  const [filters, setFilters] = useState<CourseFilters>(EMPTY_COURSE_FILTERS);
  const [view, setView] = useState<View>("courses");

  const update = (patch: Partial<CourseFilters>) => setFilters({ ...filters, ...patch });
  const toggleTopic = (t: string) =>
    update({ topics: filters.topics.includes(t) ? filters.topics.filter((x) => x !== t) : [...filters.topics, t] });

  const coverage = topicCoverage(tier);
  // Courses with mapped topics first; the rest keep the diagram order.
  const shown = filterCourses(tier.courses, filters).toSorted((a, b) => Number(!a.topics.length) - Number(!b.topics.length));
  const dirty = filters.search || filters.university || filters.topics.length;
  const unis = universities(tier.courses);
  // Courses that list no topics can't be placed in the grid.
  const mapped = shown.filter((c) => c.topics.length);
  const rows = coverage.toSorted((a, b) => b.count - a.count);

  return (
    <div className="grid gap-8 lg:grid-cols-[19rem_1fr] lg:gap-10">
      <aside className="flex flex-col gap-5 lg:sticky lg:top-28 lg:max-h-[calc(100vh-8rem)] lg:self-start lg:overflow-y-auto lg:pr-1 lg:[scrollbar-color:var(--color-neutral-600)_transparent] lg:[scrollbar-width:thin]">
        <Input
          id="tier-search"
          type="search"
          size="sm"
          placeholder="Search course, instructor, topic"
          aria-label="Search courses"
          value={filters.search}
          onChange={(e) => update({ search: e.target.value })}
        />
        {unis.length > 1 && (
          <Select
            id="tier-university"
            label="University"
            value={filters.university}
            onChange={(university) => update({ university })}
            options={[{ value: "", label: "All universities" }, ...unis.map((u) => ({ value: u, label: u }))]}
          />
        )}

        <div className="flex flex-col gap-3">
          <p className={`${EYEBROW} flex items-center gap-3 text-accent-300`}>
            Topics
            <span aria-hidden className="h-px flex-1 bg-neutral-700" />
          </p>
          <p className="font-secondary text-xs text-neutral-200">
            Pick topics to find courses that cover <em>all</em> of them. The number is how many courses teach it.
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {coverage.map(({ topic, count }) => (
              <li key={topic}>
                <button type="button" aria-pressed={filters.topics.includes(topic)} onClick={() => toggleTopic(topic)} className={pill(filters.topics.includes(topic))}>
                  {topic}
                  <span className="ml-1.5 font-mono text-[0.65rem] text-neutral-300">{count}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {dirty ? (
          <button
            type="button"
            onClick={() => setFilters(EMPTY_COURSE_FILTERS)}
            className="flex cursor-pointer items-center gap-1.5 self-start font-main text-sm text-neutral-200 hover:text-neutral-50"
          >
            <RotateCcw aria-hidden className="size-3.5" /> Clear filters
          </button>
        ) : null}
      </aside>

      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-neutral-200" aria-live="polite">
            <span className="font-semibold text-neutral-50 tabular-nums">{shown.length}</span> of {tier.courses.length} courses
          </p>
          <div className="flex gap-1 rounded-full border border-neutral-600 bg-neutral-800/40 p-1" role="tablist" aria-label="View">
            {VIEWS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={view === id}
                onClick={() => setView(id)}
                className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 font-main text-xs tracking-normal transition-colors ${
                  view === id ? "bg-accent-400/20 text-accent-100" : "text-neutral-100 hover:text-neutral-50"
                }`}
              >
                <Icon aria-hidden className="size-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {shown.length === 0 ? (
          <div className={`${PANEL} flex flex-col items-center gap-3 px-6 py-16 text-center`}>
            <SearchX aria-hidden className="size-8 text-neutral-300" />
            <p className="font-secondary text-neutral-100">No course covers that combination yet.</p>
          </div>
        ) : view === "courses" ? (
          <div className="grid gap-5 xl:grid-cols-2">
            {shown.map((c, i) => (
              <CourseCard key={courseKey(c, i)} course={c} highlight={filters.topics} />
            ))}
          </div>
        ) : mapped.length === 0 ? (
          <p className={`${PANEL} px-6 py-10 text-center font-secondary text-neutral-100`}>
            None of these courses has its topics mapped yet.
          </p>
        ) : (
          <div className={`${PANEL} overflow-x-auto`}>
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">Which course covers which topic</caption>
              <thead>
                <tr className="border-b border-neutral-600">
                  <th scope="col" className="sticky left-0 z-10 bg-neutral-800 px-4 py-3 font-main text-xs font-normal text-neutral-200">
                    Topic
                  </th>
                  {mapped.map((c, i) => (
                    <th
                      key={courseKey(c, i)}
                      scope="col"
                      title={`${c.university} · ${c.title ?? ""} · ${c.term ?? ""}`}
                      className="min-w-22 px-2 py-3 text-center align-bottom font-main text-[0.7rem] font-normal leading-tight text-neutral-100"
                    >
                      {shortUniversity(c.university)}
                      <span className="block font-mono text-[0.65rem] text-neutral-300">{shortTerm(c.term)}</span>
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-3 text-right font-main text-xs font-normal text-neutral-200">
                    Courses
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ topic, count }) => {
                  const active = filters.topics.includes(topic);
                  return (
                    <tr key={topic} className={`border-b border-neutral-700/60 last:border-0 ${active ? "bg-accent-400/10" : "hover:bg-neutral-700/30"}`}>
                      <th scope="row" className="sticky left-0 z-10 min-w-48 bg-neutral-800 px-4 py-2 font-normal sm:min-w-60">
                        <button
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleTopic(topic)}
                          className={`cursor-pointer text-left font-secondary text-sm ${active ? "text-accent-100" : "text-neutral-50 hover:text-accent-200"}`}
                        >
                          {topic}
                        </button>
                      </th>
                      {mapped.map((c, i) => (
                        <td key={courseKey(c, i)} className="px-2 py-2 text-center">
                          {c.topics.includes(topic) ? (
                            <span className="inline-block size-2.5 rounded-full bg-accent-300" aria-label="covered" />
                          ) : (
                            <span className="inline-block size-1 rounded-full bg-neutral-600" aria-label="not covered" />
                          )}
                        </td>
                      ))}
                      <td className="px-3 py-2 text-right font-mono text-xs text-neutral-200 tabular-nums">{count}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default TierExplorer;
