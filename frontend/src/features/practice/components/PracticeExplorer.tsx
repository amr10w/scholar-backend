"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Circle, Code2, Image as ImageIcon, Lightbulb, RotateCcw, SearchX } from "lucide-react";
import { Input } from "@/src/components/ui/InputField/Input";
import Select from "@/src/components/ui/Select/Select";
import {
  EMPTY_FILTERS,
  filterQuestions,
  filtersFromParams,
  filtersToQuery,
  type PracticeFilters,
  type SolvedFilter,
} from "../practice.filter";
import { DIFFICULTY_STYLE, PANEL } from "../practice.style";
import type { PracticeFacets, QuestionSummary } from "../practice.type";
import useSolved, { resetSolved, toggleSolved } from "../useProgress";
import DifficultyChip from "./DifficultyChip";
import { textDir } from "../practice.type";

const PAGE = 40;

interface PracticeExplorerProps {
  questions: QuestionSummary[];
  facets: PracticeFacets;
  bank: string;
  basePath: string;
}

const pill = (active: boolean) =>
  `cursor-pointer whitespace-nowrap rounded-full border px-3 py-1.5 font-main text-sm tracking-normal transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300 ${
    active
      ? "border-accent-300 bg-accent-400/15 text-accent-100"
      : "border-neutral-500 text-neutral-100 hover:border-neutral-300 hover:text-neutral-50"
  }`;

const ProgressBar = ({ value, total }: { value: number; total: number }) => (
  <div className="h-1 w-full overflow-hidden rounded-full bg-neutral-700" aria-hidden>
    <div
      className="h-full rounded-full bg-accent-400 transition-[width] duration-500"
      style={{ width: `${total ? (value / total) * 100 : 0}%` }}
    />
  </div>
);

const PracticeExplorer = ({ questions, facets, bank, basePath }: PracticeExplorerProps) => {
  const params = useSearchParams();
  const [filters, setFilters] = useState<PracticeFilters>(() => filtersFromParams(params));
  const [limit, setLimit] = useState(PAGE);
  const solved = useSolved(bank);

  const update = (patch: Partial<PracticeFilters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    setLimit(PAGE);
    // Native history API keeps useSearchParams in sync without a server round-trip.
    window.history.replaceState(null, "", `${basePath}${filtersToQuery(next)}`);
  };

  const shown = filterQuestions(questions, filters, solved);
  const solvedTotal = questions.filter((q) => solved.has(q.id)).length;
  const isFiltered = filtersToQuery(filters) !== "";

  const sectionSolved = (slug: string) =>
    questions.filter((q) => q.sectionSlug === slug && solved.has(q.id)).length;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10">
      {/* Sections + overall progress */}
      <aside className="flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start">
        <div className={`${PANEL} p-5`}>
          <div className="flex items-baseline justify-between">
            <p className="font-secondary text-xs uppercase tracking-eyebrow text-accent-300">Your progress</p>
            <p className="font-main text-sm text-neutral-100 tabular-nums">
              <span className="text-neutral-50">{solvedTotal}</span> / {questions.length}
            </p>
          </div>
          <div className="mt-3">
            <ProgressBar value={solvedTotal} total={questions.length} />
          </div>
          <p className="mt-3 font-secondary text-xs leading-relaxed text-neutral-200">
            Saved in this browser only. No account needed.
          </p>
          {solvedTotal > 0 && (
            <button
              type="button"
              onClick={() => resetSolved(bank)}
              className="mt-3 flex cursor-pointer items-center gap-1.5 font-main text-xs text-neutral-200 hover:text-danger-200"
            >
              <RotateCcw className="size-3.5" /> Reset progress
            </button>
          )}
        </div>

        <nav aria-label="Sections" className={`${PANEL} p-2`}>
          <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
            {[{ slug: "", name: "All sections", count: questions.length }, ...facets.sections].map((s) => {
              const active = filters.section === s.slug;
              const done = s.slug ? sectionSolved(s.slug) : solvedTotal;
              return (
                <li key={s.slug || "all"} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => update({ section: s.slug })}
                    className={`flex w-full cursor-pointer flex-col gap-1.5 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      active ? "bg-neutral-700/70" : "hover:bg-neutral-700/35"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className={`font-main text-sm tracking-normal ${active ? "text-neutral-50" : "text-neutral-100"}`}>
                        {s.name}
                      </span>
                      <span className="font-main text-xs text-neutral-200 tabular-nums">
                        {done > 0 ? `${done}/` : ""}
                        {s.count}
                      </span>
                    </span>
                    <span className="hidden lg:block">
                      <ProgressBar value={done} total={s.count} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-col gap-5">
        {/* Toolbar */}
        <div className="flex flex-col gap-3">
          <Input
            id="practice-search"
            type="search"
            size="sm"
            placeholder="Search titles, topics, skills or #id"
            aria-label="Search questions"
            value={filters.search}
            onChange={(e) => update({ search: e.target.value })}
          />
          <div className="flex flex-wrap items-center gap-2">
            {facets.difficulties.length > 0 && (
              <button type="button" aria-pressed={!filters.difficulty} onClick={() => update({ difficulty: "" })} className={pill(!filters.difficulty)}>
                Any level
              </button>
            )}
            {facets.difficulties.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={filters.difficulty === d}
                onClick={() => update({ difficulty: filters.difficulty === d ? "" : d })}
                className={`${pill(filters.difficulty === d)} flex items-center gap-1.5`}
              >
                <span aria-hidden className={`size-1.5 rounded-full ${DIFFICULTY_STYLE[d].dot}`} />
                {DIFFICULTY_STYLE[d].label}
              </button>
            ))}
            <div className="flex w-full gap-2 sm:ml-auto sm:w-auto">
              <div className="flex-1 sm:w-52 sm:flex-none">
                <Select
                  id="practice-type"
                  label="Question type"
                  value={filters.type}
                  onChange={(type) => update({ type })}
                  options={[{ value: "", label: "All types" }, ...facets.types.map((t) => ({ value: t, label: t }))]}
                />
              </div>
              <div className="flex-1 sm:w-36 sm:flex-none">
                <Select
                  id="practice-status"
                  label="Status"
                  value={filters.solved === "all" ? "" : filters.solved}
                  onChange={(v) => update({ solved: (v || "all") as SolvedFilter })}
                  options={[
                    { value: "", label: "Any status" },
                    { value: "todo", label: "To do" },
                    { value: "solved", label: "Solved" },
                  ]}
                />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-sm text-neutral-200" aria-live="polite">
              Showing <span className="font-semibold text-neutral-50 tabular-nums">{shown.length}</span> of {questions.length}
            </p>
            {isFiltered && (
              <button
                type="button"
                onClick={() => update(EMPTY_FILTERS)}
                className="cursor-pointer font-main text-sm text-accent-300 hover:text-accent-200"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Results */}
        {shown.length === 0 ? (
          <div className={`${PANEL} flex flex-col items-center gap-3 px-6 py-16 text-center`}>
            <SearchX className="size-10 text-neutral-300" />
            <p className="font-main text-h4-sm text-neutral-50">No questions match</p>
            <p className="font-secondary text-sm text-neutral-200">Try a broader search or clear a filter.</p>
          </div>
        ) : (
          <ol className="flex flex-col gap-2.5">
            {shown.slice(0, limit).map((q) => {
              const isSolved = solved.has(q.id);
              return (
                <li
                  key={q.id}
                  className={`group relative flex items-center gap-3 rounded-2xl border bg-neutral-800/35 py-3.5 pr-4 pl-3 transition-all duration-200 hover:border-accent-400 hover:bg-neutral-800/60 sm:gap-4 sm:pl-4 ${
                    isSolved ? "border-accent-600/60" : "border-neutral-600"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSolved(bank, q.id)}
                    aria-label={isSolved ? `Mark #${q.id} as not solved` : `Mark #${q.id} as solved`}
                    aria-pressed={isSolved}
                    className="relative z-10 shrink-0 cursor-pointer rounded-full text-neutral-300 transition-colors hover:text-accent-300 focus-visible:outline-2 focus-visible:outline-accent-300"
                  >
                    {isSolved ? <CheckCircle2 className="size-5 text-accent-300" /> : <Circle className="size-5" />}
                  </button>

                  <span className="hidden w-10 shrink-0 font-mono text-xs text-neutral-300 tabular-nums sm:block">
                    #{String(q.id).padStart(3, "0")}
                  </span>

                  <div className="min-w-0 flex-1">
                    <Link
                      href={`${basePath}/${q.id}`}
                      lang={q.lang}
                      dir={textDir(q.lang)}
                      className="font-main text-base tracking-normal text-neutral-50 after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none group-focus-within:text-accent-200"
                    >
                      {q.title}
                    </Link>
                    <p className="mt-0.5 truncate font-secondary text-xs text-neutral-200">
                      <span className="sm:hidden">#{q.id} · </span>
                      {q.topic} · {q.type}
                    </p>
                  </div>

                  {q.hasCode && (
                    <Code2 aria-label="Includes code" className="hidden size-4 shrink-0 text-neutral-300 sm:block" />
                  )}
                  {q.hasFigure && (
                    <ImageIcon aria-label="Includes a figure" className="hidden size-4 shrink-0 text-neutral-300 sm:block" />
                  )}
                  {q.hasSolution && (
                    <Lightbulb aria-label="Has a worked solution" className="hidden size-4 shrink-0 text-primary-300 sm:block" />
                  )}
                  <DifficultyChip difficulty={q.difficulty} />
                </li>
              );
            })}
          </ol>
        )}

        {shown.length > limit && (
          <button
            type="button"
            onClick={() => setLimit(limit + PAGE)}
            className="mx-auto cursor-pointer rounded-full border border-neutral-500 px-5 py-2 font-main text-sm text-neutral-100 transition-colors hover:border-accent-300 hover:text-accent-200"
          >
            Show {Math.min(PAGE, shown.length - limit)} more
          </button>
        )}
      </div>
    </div>
  );
};

export default PracticeExplorer;
