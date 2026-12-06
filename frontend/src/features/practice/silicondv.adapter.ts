// Maps SiliconDV's practice data (vendor/silicondv, a git subtree of
// github.com/AbinayaS-19/silicondv) onto our Question shape at load time, so a
// `git subtree pull` is all it takes to pick up new problems.
import type { Difficulty, Question, QuizItem } from "./practice.type";

export const SILICONDV_AUTHOR = "Abinaya";
export const SILICONDV_URL = "https://silicondv.com";
export const SILICONDV_CREDIT = `${SILICONDV_AUTHOR}, SiliconDV (silicondv.com)`;

interface SdvTrack {
  id: string;
  title: string;
}

interface SdvProblem {
  id: string;
  track: string;
  level: string;
  /** "<track number>.<position>", e.g. "2.6". */
  num: string;
  title: string;
  statement: string;
  starter?: string | null;
  solution?: string | null;
  /** "code" solutions are SystemVerilog; the others are prose. */
  solution_kind?: string;
  details?: string | null;
  example?: string | null;
  constraints?: string[];
  hints?: string[];
  takeaway?: string | null;
  quiz?: { q: string; choices: string[]; answer: number; why?: string }[];
}

export interface SdvData {
  tracks: SdvTrack[];
  problems: SdvProblem[];
}

const LEVELS: Record<string, Difficulty> = {
  beginner: "Easy",
  intermediate: "Medium",
  advanced: "Hard",
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Stable numeric id from "<track>.<n>": 2.6 -> 206. Our routes need numbers; hers are strings. */
export const sdvNumericId = (num: string): number | null => {
  const m = /^(\d+)\.(\d+)$/.exec(num.trim());
  if (!m) return null;
  const [major, minor] = [Number(m[1]), Number(m[2])];
  return minor < 100 ? major * 100 + minor : null;
};

const text = (s: string | null | undefined) => s?.trim() ?? "";
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const fromSiliconDV = (data: SdvData): Question[] => {
  const tracks = new Map(data.tracks.map((t) => [t.id, t.title]));
  const seen = new Set<number>();

  return data.problems.flatMap((p): Question[] => {
    const id = sdvNumericId(p.num);
    // Skip rather than crash the bank if upstream changes its numbering.
    if (id === null || seen.has(id)) return [];
    seen.add(id);

    const section = tracks.get(p.track) ?? p.track;
    const isCode = p.solution_kind === "code";
    const explanation = [text(p.details), text(p.example) && `Example:\n${text(p.example)}`]
      .filter(Boolean)
      .join("\n\n");

    return [
      {
        id,
        section,
        sectionSlug: slugify(p.track),
        topic: section,
        subtopic: p.level ? p.level[0]!.toUpperCase() + p.level.slice(1) : "",
        type: isCode ? "Coding" : "Design",
        difficulty: LEVELS[p.level] ?? null,
        title: p.title,
        code: text(p.starter) || null,
        problem: text(p.statement),
        requirements: [],
        constraints: p.constraints ?? [],
        skills: [],
        hints: p.hints ?? [],
        mistakes: [],
        notes: text(p.takeaway),
        solution: (isCode ? explanation : [text(p.solution), explanation].filter(Boolean).join("\n\n")) || null,
        solutionCode: isCode ? text(p.solution) || null : null,
        quiz: toQuiz(p.quiz),
        credit: SILICONDV_CREDIT,
      },
    ];
  });
};

/** Keeps only well-formed items: a question, 2+ choices and an answer index that exists. */
const toQuiz = (items: SdvProblem["quiz"]): QuizItem[] =>
  (items ?? []).flatMap((it) =>
    it.q?.trim() && it.choices?.length >= 2 && Number.isInteger(it.answer) && it.choices[it.answer] !== undefined
      ? [{ question: it.q.trim(), choices: it.choices, answer: it.answer, why: text(it.why) }]
      : [],
  );

// ---------------------------------------------------------------------------
// Interview questions: these live only in the site's index.html, so we read them
// from its (regular, hand-written) markup. The tests pin the counts, so an
// upstream markup change fails loudly instead of silently dropping questions.

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Tag-free, entity-decoded, whitespace-collapsed text of an HTML fragment; <code> becomes `backticks` for RichText. */
export const htmlText = (html: string): string =>
  html
    .replace(/<code>([\s\S]*?)<\/code>/g, "`$1`")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) =>
      e[0] === "#"
        ? String.fromCodePoint(e[1]?.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
        : (ENTITIES[e.toLowerCase()] ?? m),
    )
    .replace(/\s+/g, " ")
    .trim();

const paragraphs = (html: string) => [...html.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => htmlText(m[1]!)).filter(Boolean);

/** The text after a note's <strong> label, e.g. "Common follow up". */
const note = (html: string, label: string) => {
  const m = new RegExp(`<strong>\\s*${label}\\s*</strong>([\\s\\S]*?)</div>`, "i").exec(html);
  return m ? htmlText(m[1]!) : "";
};

const interviewQuestion = (
  id: number,
  section: string,
  sectionSlug: string,
  question: string,
  answer: string,
  extra: Partial<Question> = {},
): Question => ({
  id,
  section,
  sectionSlug,
  topic: section,
  subtopic: "",
  type: "Interview",
  difficulty: null,
  title: question,
  code: null,
  problem: question,
  requirements: [],
  constraints: [],
  skills: [],
  hints: [],
  mistakes: [],
  notes: "",
  solution: answer || null,
  credit: SILICONDV_CREDIT,
  ...extra,
});

/** "DV fundamentals" … "Scenarios" groups: model answer, follow-up, common mistake and interviewer tip. */
const groupedInterviewQuestions = (html: string): Question[] =>
  [...html.matchAll(/<section class="question-group" id="iq-([\w-]+)"[\s\S]*?<\/section>/g)].flatMap((g, gi) => {
    const block = g[0];
    const section = htmlText(/<h3[^>]*>([\s\S]*?)<\/h3>/.exec(block)?.[1] ?? g[1]!);
    return [...block.matchAll(/<article class="interview-question">([\s\S]*?)<\/article>/g)].map((a, ai) => {
      const body = a[1]!;
      const answerHtml = body.replace(/<div class="answer-notes">[\s\S]*?<\/div><\/div>/, "").replace(/<p class="interview-tip">[\s\S]*?<\/p>/, "");
      const followUp = note(body, "Common follow up");
      const answer = [...paragraphs(answerHtml), followUp && `Common follow-up: ${followUp}`].filter(Boolean).join("\n\n");
      const mistake = note(body, "Mistake candidates make");
      const tip = /<p class="interview-tip">([\s\S]*?)<\/p>/.exec(body)?.[1] ?? "";
      return interviewQuestion(
        (gi + 1) * 100 + ai + 1,
        section,
        slugify(section),
        htmlText(/<h4>([\s\S]*?)<\/h4>/.exec(body)?.[1] ?? ""),
        answer,
        { mistakes: mistake ? [mistake] : [], notes: capitalize(htmlText(tip).replace(/^Interview tip:\s*/i, "")) },
      );
    });
  });

/** The short <details> Q&As on the "Interview practice" page. */
const quickInterviewQuestions = (html: string, firstId: number): Question[] => {
  const page = /<section[^>]*id="interview"[\s\S]*?<div class="answer-set">([\s\S]*?)<\/div>\s*<nav/.exec(html)?.[1] ?? "";
  return [...page.matchAll(/<details>\s*<summary>([\s\S]*?)<\/summary>\s*<div class="answer">([\s\S]*?)<\/div>\s*<\/details>/g)].map(
    (d, i) => interviewQuestion(firstId + i, "Quick answers", "quick-answers", htmlText(d[1]!), paragraphs(d[2]!).join("\n\n")),
  );
};

/** Every interview question on silicondv.com: the 7 topic groups (ids 101…), then the quick answers (ids 801…). */
export const interviewFromSiliconDV = (html: string): Question[] => {
  const grouped = groupedInterviewQuestions(html);
  const lastGroup = Math.max(0, ...grouped.map((q) => Math.floor(q.id / 100)));
  return [...grouped, ...quickInterviewQuestions(html, (lastGroup + 1) * 100 + 1)];
};
