import Link from "next/link";
import { tierHref } from "../roadmaps.data";
import { shortTerm, universityMatrix } from "../roadmaps.logic";
import { PANEL } from "../roadmaps.style";
import type { Roadmap } from "../roadmaps.type";

/** Which faculty teaches which tier, and in which year/term. */
const UniversityMatrix = ({ roadmap }: { roadmap: Roadmap }) => (
  <div className={`${PANEL} overflow-x-auto`}>
    <table className="w-full border-collapse text-left">
      <caption className="sr-only">Courses offered by each university for every tier</caption>
      <thead>
        <tr className="border-b border-neutral-600">
          <th scope="col" className="sticky left-0 z-10 bg-neutral-800 px-4 py-3 font-main text-xs font-normal text-neutral-200">
            University
          </th>
          {roadmap.tiers.map((t) => (
            <th key={t.slug} scope="col" className="min-w-24 px-2 py-3 text-center font-main text-xs font-normal">
              <Link href={tierHref(roadmap.slug, t.slug)} title={t.title} className="text-neutral-100 hover:text-accent-200">
                Tier {t.number}
                <span className="block truncate font-secondary text-[0.65rem] text-neutral-300">{t.title}</span>
              </Link>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {universityMatrix(roadmap).map(({ university, cells }) => (
          <tr key={university} className="border-b border-neutral-700/60 last:border-0 hover:bg-neutral-700/30">
            <th scope="row" className="sticky left-0 z-10 bg-neutral-800 px-4 py-2.5 font-secondary text-sm font-normal whitespace-nowrap text-neutral-50">
              {university}
            </th>
            {cells.map((courses, i) => (
              <td key={roadmap.tiers[i].slug} className="px-2 py-2.5 text-center">
                {courses.length ? (
                  <div className="flex flex-col items-center gap-1">
                    {courses.map((c, j) => (
                      <span
                        key={j}
                        title={`${c.title ?? "Course"}${c.term ? ` · ${c.term}` : ""}`}
                        className="rounded-full bg-accent-400/20 px-2 py-0.5 font-mono text-[0.65rem] whitespace-nowrap text-accent-100"
                      >
                        {shortTerm(c.term) || "✓"}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span aria-label="not offered" className="text-neutral-600">·</span>
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default UniversityMatrix;
