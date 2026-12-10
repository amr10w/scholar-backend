import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, ArrowUpRight, ChevronRight, Lightbulb, MessageSquareQuote } from "lucide-react";
import { ToolsContainer } from "@/src/features/tools";
import LightingGlow from "@/src/components/ui/LightingGlow/LightingGlow";
import { PANEL } from "../practice.style";
import type { Figure, Question, QuestionSource } from "../practice.type";
import CodeBlock from "./CodeBlock";
import DifficultyChip from "./DifficultyChip";
import HintReveal from "./HintReveal";
import QuizCheck from "./QuizCheck";
import RichText from "./RichText";
import SolvedToggle from "./SolvedToggle";
import { textDir } from "../practice.type";

const SOURCE_KIND: Record<QuestionSource["kind"], string> = { web: "Web", pdf: "PDF", linkedin: "LinkedIn" };

const Sources = ({ sources }: { sources: QuestionSource[] }) => (
  <ul className="flex flex-col gap-2">
    {sources.map((s) => (
      <li key={s.url}>
        <a
          href={s.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`${PANEL} group flex items-center gap-3 px-4 py-3 transition-colors hover:border-accent-400`}
        >
          <span className="shrink-0 rounded-full bg-neutral-700/70 px-2.5 py-0.5 font-main text-xs text-neutral-100">{SOURCE_KIND[s.kind]}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-main text-sm text-neutral-50">{s.title}</span>
            {s.kind === "web" && <span className="block font-secondary text-xs text-neutral-200">{s.site}</span>}
          </span>
          <ArrowUpRight aria-hidden className="size-4 shrink-0 text-neutral-200 group-hover:text-accent-300" />
        </a>
      </li>
    ))}
  </ul>
);

interface QuestionDetailProps {
  question: Question;
  prev?: Pick<Question, "id" | "title">;
  next?: Pick<Question, "id" | "title">;
  bank: string;
  basePath: string;
  bankName: string;
}

const Block = ({ label, children }: { label: string; children: ReactNode }) => (
  <section className="flex flex-col gap-3">
    <h2 className="flex items-center gap-3 font-secondary text-xs uppercase tracking-eyebrow text-accent-300">
      {label}
      <span aria-hidden className="h-px flex-1 bg-neutral-700" />
    </h2>
    {children}
  </section>
);

const Bullets = ({ items, marker = "accent" }: { items: string[]; marker?: "accent" | "primary" }) => (
  <ul className="flex flex-col gap-2.5">
    {items.map((item, i) => (
      <li key={i} className="flex gap-3 font-secondary text-sm leading-relaxed text-neutral-50">
        <span
          aria-hidden
          className={`mt-2 size-1.5 shrink-0 rounded-full ${marker === "accent" ? "bg-accent-300" : "bg-primary-300"}`}
        />
        <span>
          <RichText text={item} />
        </span>
      </li>
    ))}
  </ul>
);

/** Circuit figures on a light card (they're drawn black-on-white); click opens the full image. */
const Figures = ({ figures }: { figures: Figure[] }) => (
  <div className="flex flex-wrap gap-4">
    {figures.map((f) => (
      <a
        key={f.src}
        href={f.src}
        target="_blank"
        rel="noopener noreferrer"
        title="Open full size"
        className="block max-w-full overflow-hidden rounded-xl border border-neutral-600 bg-white p-2 transition-colors hover:border-accent-300"
      >
        <Image src={f.src} width={f.width} height={f.height} alt={f.alt} className="h-auto max-w-full" />
      </a>
    ))}
  </div>
);

/** Typography for importer-made answer HTML: paragraphs, lists, tables, code and callouts. */
const ANSWER_HTML = [
  "flex min-w-0 flex-col gap-3 font-secondary text-sm leading-relaxed text-neutral-50",
  "[&_b]:font-semibold [&_strong]:font-semibold",
  "[&_ul]:list-disc [&_ol]:list-decimal [&_ul]:ps-5 [&_ol]:ps-5 [&_li]:my-1",
  "[&_table]:block [&_table]:w-full [&_table]:overflow-x-auto [&_table]:border-collapse",
  "[&_th]:border [&_th]:border-neutral-600 [&_th]:bg-neutral-800/60 [&_th]:px-3 [&_th]:py-2 [&_th]:text-start",
  "[&_td]:border [&_td]:border-neutral-600 [&_td]:px-3 [&_td]:py-2 [&_td]:align-top",
  "[&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-neutral-600 [&_pre]:bg-neutral-900/70 [&_pre]:p-3 [&_pre]:text-start [&_pre]:[direction:ltr]",
  "[&_code]:font-mono [&_code]:text-[0.85em] [&_code]:text-accent-200",
  "[&_blockquote]:rounded-xl [&_blockquote]:border-s-4 [&_blockquote]:border-accent-300 [&_blockquote]:bg-accent-400/10 [&_blockquote]:px-4 [&_blockquote]:py-2",
].join(" ");

/** Spoiler-style panel: closed by default so the answer-adjacent material doesn't leak. */
const Reveal = ({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) => (
  <details className={`${PANEL} group open:border-neutral-500`}>
    <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 font-main text-base text-neutral-50 [&::-webkit-details-marker]:hidden">
      {icon}
      {title}
      <ChevronRight aria-hidden className="ml-auto size-4 text-neutral-200 transition-transform group-open:rotate-90" />
    </summary>
    <div className="border-t border-neutral-700 px-5 py-4">{children}</div>
  </details>
);

const QuestionDetail = ({ question: q, prev, next, bank, basePath, bankName }: QuestionDetailProps) => (
  <>
    <section className="relative overflow-hidden border-b border-neutral-700 bg-brand-gradient">
      <div aria-hidden className="pointer-events-none absolute -top-20 right-[8%] h-56 w-96">
        <LightingGlow variant="accent" className="blur-[150px]" />
      </div>
      <ToolsContainer className="relative z-10 pt-28 pb-10 lg:pt-32">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 font-secondary text-xs text-neutral-200">
          <Link href="/practice" className="hover:text-neutral-50">Practice</Link>
          <ChevronRight aria-hidden className="size-3" />
          <Link href={basePath} className="hover:text-neutral-50">{bankName}</Link>
          <ChevronRight aria-hidden className="size-3" />
          <Link href={`${basePath}?section=${q.sectionSlug}`} className="hover:text-neutral-50">{q.section}</Link>
        </nav>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm text-neutral-200">#{String(q.id).padStart(3, "0")}</span>
          <DifficultyChip difficulty={q.difficulty} />
          <span className="rounded-full border border-neutral-500 px-2.5 py-0.5 font-main text-xs text-neutral-100">{q.type}</span>
        </div>

        <h1 lang={q.lang} dir={textDir(q.lang)} className="mt-4 font-main text-h2-sm tracking-display text-neutral-50 lg:text-h1-sm">{q.title}</h1>
        <p className="mt-3 font-secondary text-subtext text-neutral-100">
          {q.topic}
          {q.subtopic && q.subtopic !== q.topic ? <span className="text-neutral-200"> · {q.subtopic}</span> : null}
        </p>
      </ToolsContainer>
    </section>

    <ToolsContainer className="mt-12">
      <div className="grid gap-10 lg:grid-cols-[1fr_18rem] lg:gap-12">
        <article className="flex min-w-0 flex-col gap-10">
          {/* Interview questions are their own title: don't print them twice, nor an empty block. */}
          {(q.problem.trim() !== q.title.trim() || q.figures?.length || q.credit) && (
          <Block label="Problem">
            {q.problem.trim() !== q.title.trim() && (
              <p className="font-secondary text-base leading-loose whitespace-pre-line text-neutral-50">
                <RichText text={q.problem} />
              </p>
            )}
            {q.figures?.length ? <Figures figures={q.figures} /> : null}
            {q.credit && <p className="font-secondary text-xs text-neutral-200">Credit: {q.credit}</p>}
          </Block>
          )}

          {q.code?.trim() && <CodeBlock code={q.code} />}

          {q.requirements.length > 0 && (
            <Block label="Your answer should">
              <Bullets items={q.requirements} />
            </Block>
          )}

          {q.constraints.length > 0 && (
            <Block label="Constraints">
              <Bullets items={q.constraints} marker="primary" />
            </Block>
          )}

          {q.hints.length > 0 && (
            <Block label="Stuck?">
              <HintReveal hints={q.hints} />
            </Block>
          )}

          {q.quiz?.length ? (
            <Block label="Check yourself">
              <QuizCheck items={q.quiz} />
            </Block>
          ) : null}

          {q.sources?.length ? (
            <Block label="Where it's asked">
              <p className="font-secondary text-sm text-neutral-200">
                No model answer yet. These {q.sources.length === 1 ? "source asks" : `${q.sources.length} sources ask`} this question; most include an answer.
              </p>
              <Sources sources={q.sources} />
            </Block>
          ) : null}

          <div className="flex flex-col gap-3">
            {(q.solution || q.solutionCode || q.solutionHtml) && (
              <Reveal icon={<Lightbulb className="size-4 text-primary-300" />} title="Worked solution">
                <div className="flex min-w-0 flex-col gap-4">
                  {q.solutionCode?.trim() && <CodeBlock code={q.solutionCode} />}
                  {q.solution && (
                    <p className="font-secondary text-sm leading-relaxed whitespace-pre-line text-neutral-50">
                      <RichText text={q.solution} />
                    </p>
                  )}
                  {q.solutionHtml && (
                    <div
                      lang={q.lang}
                      dir={textDir(q.lang)}
                      className={ANSWER_HTML}
                      // Reduced to an allowlist of attribute-free tags by the bank's importer (scripts/import-qa-guide.mjs).
                      dangerouslySetInnerHTML={{ __html: q.solutionHtml }}
                    />
                  )}
                  {q.solutionFigures?.length ? <Figures figures={q.solutionFigures} /> : null}
                </div>
              </Reveal>
            )}
            {q.mistakes.length > 0 && (
              <Reveal icon={<AlertTriangle className="size-4 text-danger-300" />} title="Common mistakes">
                <Bullets items={q.mistakes} marker="primary" />
              </Reveal>
            )}
            {q.notes && (
              <Reveal icon={<MessageSquareQuote className="size-4 text-primary-300" />} title="What the interviewer is checking">
                <p className="font-secondary text-sm leading-relaxed text-neutral-50">
                  <RichText text={q.notes} />
                </p>
              </Reveal>
            )}
          </div>
        </article>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start">
          <SolvedToggle bank={bank} id={q.id} />

          {q.askedAt?.length ? (
            <div className={`${PANEL} p-5`}>
              <p className="font-secondary text-xs uppercase tracking-eyebrow text-accent-300">Reported at</p>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {q.askedAt.map((c) => (
                  <li key={c} className="rounded-full bg-neutral-700/70 px-2.5 py-1 font-main text-xs text-neutral-50">
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {q.skills.length > 0 && (
            <div className={`${PANEL} p-5`}>
              <p className="font-secondary text-xs uppercase tracking-eyebrow text-accent-300">Skills practiced</p>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {q.skills.map((s) => (
                  <li key={s} className="rounded-full bg-neutral-700/70 px-2.5 py-1 font-main text-xs text-neutral-50">
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <nav aria-label="Question navigation" className="grid grid-cols-2 gap-2">
            {prev ? (
              <Link
                href={`${basePath}/${prev.id}`}
                title={prev.title}
                className={`${PANEL} flex flex-col gap-1 p-3 transition-colors hover:border-accent-400`}
              >
                <span className="flex items-center gap-1 font-main text-xs text-neutral-200"><ArrowLeft className="size-3.5" /> Previous</span>
                <span className="line-clamp-2 font-main text-sm text-neutral-50">{prev.title}</span>
              </Link>
            ) : <span />}
            {next ? (
              <Link
                href={`${basePath}/${next.id}`}
                title={next.title}
                className={`${PANEL} flex flex-col items-end gap-1 p-3 text-right transition-colors hover:border-accent-400`}
              >
                <span className="flex items-center gap-1 font-main text-xs text-neutral-200">Next <ArrowRight className="size-3.5" /></span>
                <span className="line-clamp-2 font-main text-sm text-neutral-50">{next.title}</span>
              </Link>
            ) : <span />}
          </nav>

          <Link href={basePath} className="text-center font-main text-sm text-accent-300 hover:text-accent-200">
            ← All {bankName} questions
          </Link>
        </aside>
      </div>
    </ToolsContainer>
  </>
);

export default QuestionDetail;
