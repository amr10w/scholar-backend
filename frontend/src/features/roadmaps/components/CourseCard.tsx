import { ChevronRight, GraduationCap, ListTree } from "lucide-react";
import { shortTerm } from "../roadmaps.logic";
import { PANEL, topicTag } from "../roadmaps.style";
import type { Course } from "../roadmaps.type";
import ResourceLinks from "./ResourceLinks";

interface CourseCardProps {
  course: Course;
  /** Topics currently selected in the filter, highlighted in the card. */
  highlight?: string[];
}

const CourseCard = ({ course: c, highlight = [] }: CourseCardProps) => (
  <article className={`${PANEL} flex min-w-0 flex-col gap-4 p-5 transition-colors hover:border-neutral-500`}>
    <header className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 font-main text-sm tracking-normal text-accent-200">
          <GraduationCap aria-hidden className="size-4" />
          {c.university}
        </span>
        {c.term && (
          <span title={c.term} className="rounded-full border border-neutral-500 px-2 py-0.5 font-mono text-[0.7rem] text-neutral-100">
            {shortTerm(c.term)}
          </span>
        )}
      </div>
      <h3 className="font-main text-xl tracking-normal text-neutral-50">
        {c.title ?? <span className="text-neutral-200">Course details coming soon</span>}
      </h3>
      {c.instructors.length > 0 && <p className="font-secondary text-sm text-neutral-100">{c.instructors.join(" · ")}</p>}
    </header>

    {c.topics.length > 0 ? (
      <ul className="flex flex-wrap gap-1.5" aria-label="Topics covered">
        {c.topics.map((t) => (
          <li key={t} className={topicTag(highlight.includes(t))}>
            {t}
          </li>
        ))}
      </ul>
    ) : (
      c.outline.length === 0 && <p className="font-secondary text-xs text-neutral-300">Topics not mapped yet.</p>
    )}

    {c.outline.length > 0 && (
      <details className="group rounded-xl border border-neutral-700">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 font-main text-sm text-neutral-50 [&::-webkit-details-marker]:hidden">
          <ListTree aria-hidden className="size-4 text-accent-300" />
          Syllabus · {c.outline.length} chapters
          <ChevronRight aria-hidden className="ml-auto size-4 text-neutral-200 transition-transform group-open:rotate-90" />
        </summary>
        <ol className="grid gap-4 border-t border-neutral-700 p-3 sm:grid-cols-2">
          {c.outline.map((o, i) => (
            <li key={o.heading} className="flex flex-col gap-1.5">
              <p className="font-main text-sm text-neutral-50">
                <span className="mr-1.5 font-mono text-xs text-accent-300">{String(i + 1).padStart(2, "0")}</span>
                {o.heading}
              </p>
              <ul className="flex flex-col gap-1 pl-6">
                {o.items.map((item) => (
                  <li key={item} className="list-disc font-secondary text-xs leading-relaxed text-neutral-100 marker:text-neutral-400">
                    {item}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </details>
    )}

    <footer className="mt-auto border-t border-neutral-700 pt-4">
      <ResourceLinks resources={c.resources} />
    </footer>
  </article>
);

export default CourseCard;
