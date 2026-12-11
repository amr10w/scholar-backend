// Server-only: imported by Server Components, so the question JSON never reaches the client bundle.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import analogRaw from "./data/analog.json";
import qaRaw from "./data/qa.json";
import digitalIcRaw from "./data/digital-ic.json";
import systemverilogRaw from "./data/systemverilog.json";
import siliconDVRaw from "../../../vendor/silicondv/practice/data/problems.json";
import { SILICONDV_AUTHOR, fromSiliconDV, interviewFromSiliconDV, type SdvData } from "./silicondv.adapter";

// Her interview questions exist only in the site page itself (read at build time; cwd is the frontend root).
const siliconDVSite = readFileSync(join(process.cwd(), "vendor/silicondv/index.html"), "utf8");
import type {
  BankInfo,
  BankStat,
  Difficulty,
  PracticeFacets,
  Question,
  QuestionSummary,
  SectionInfo,
} from "./practice.type";

export const DIFFICULTY_ORDER: Difficulty[] = ["Easy", "Medium", "Hard", "Interview Challenge"];

export const PRACTICE_PATH = "/practice";
export const bankPath = (slug: string) => `${PRACTICE_PATH}/${slug}`;

interface BankDef {
  slug: string;
  name: string;
  description: string;
  source?: string;
  raw: unknown;
}

// Hub order. Adding a bank = a JSON file in ./data in the Question shape + one entry here.
const DEFS: BankDef[] = [
  {
    slug: "systemverilog",
    name: "SystemVerilog",
    description:
      "From 2-state vs 4-state types to OOP, randomization, assertions and debugging challenges, with hints and common mistakes.",
    raw: systemverilogRaw,
  },
  {
    slug: "analog",
    name: "Analog Circuit Design",
    description:
      "Concept and numerical problems on analog IC design, each with its circuit figure: amplifiers, feedback and stability, current mirrors, bandgaps and LDOs.",
    source:
      "Collected from public LinkedIn posts in the analog design community. Questions shared by another author name them in the credit line.",
    raw: analogRaw,
  },
  {
    slug: "silicondv",
    name: "SiliconDV: Design Verification",
    description:
      "Hands-on SVA, SystemVerilog and UVM problems from beginner to advanced, each with starter code, hints and a worked solution.",
    source: `Written by ${SILICONDV_AUTHOR} for SiliconDV (silicondv.com) and shared here with her permission. Every problem is hers; visit her site for the guides, quizzes and newsletter.`,
    raw: fromSiliconDV(siliconDVRaw as SdvData),
  },
  {
    slug: "silicondv-interview",
    name: "SiliconDV: DV Concepts",
    description:
      "Spoken interview questions across DV fundamentals, SystemVerilog, UVM, SVA, CDC, coverage and tricky scenarios, each with a model answer, the usual follow-up and the mistake candidates make.",
    source: `Written by ${SILICONDV_AUTHOR} for SiliconDV (silicondv.com) and shared here with her permission. Every question and answer is hers.`,
    raw: interviewFromSiliconDV(siliconDVSite),
  },
  {
    slug: "qa",
    name: "Software Testing (QA) · Arabic",
    description:
      "196 Arabic interview questions with model answers for QA roles: manual testing, API testing, Playwright, Cypress, Selenium, JMeter, SQL, AI in testing, and scenario and HR questions.",
    source: "An Arabic QA interview guide shared with the Nexus team. Answers are in Arabic, with the technical terms in English.",
    raw: qaRaw,
  },
  {
    slug: "digital-ic",
    name: "Digital IC",
    description:
      "1,345 questions across digital design and verification, from logic and CMOS to STA, CDC, SystemVerilog and UVM. Each links to the PDFs, pages and posts that ask it, with the companies it was reported at.",
    source:
      "Collected for the Nexus team from public interview-question PDFs, web pages and LinkedIn posts. There are no model answers yet: each question links to the sources that discuss it.",
    raw: digitalIcRaw,
  },
];

interface Bank extends Omit<BankDef, "raw"> {
  questions: Question[];
  byId: Map<number, Question>;
}

const BANKS = new Map<string, Bank>(
  DEFS.map(({ raw, ...def }) => {
    const questions = (raw as Question[]).toSorted((a, b) => a.id - b.id);
    return [def.slug, { ...def, questions, byId: new Map(questions.map((q) => [q.id, q])) }];
  }),
);

const bank = (slug: string) => BANKS.get(slug);

export const getBankSlugs = (): string[] => [...BANKS.keys()];

export const getBanks = (): BankInfo[] => [...BANKS.values()].map((b) => getBankInfo(b.slug)!);

export const getBankInfo = (slug: string): BankInfo | undefined => {
  const b = bank(slug);
  if (!b) return undefined;
  return {
    slug: b.slug,
    name: b.name,
    description: b.description,
    source: b.source ?? "",
    count: b.questions.length,
    sections: new Set(b.questions.map((q) => q.sectionSlug)).size,
  };
};

export const getQuestions = (slug: string): Question[] => bank(slug)?.questions ?? [];

export const getQuestion = (slug: string, id: number): Question | undefined => bank(slug)?.byId.get(id);

export const getSummaries = (slug: string): QuestionSummary[] =>
  getQuestions(slug).map(({ id, section, sectionSlug, topic, type, difficulty, title, code, skills, figures, solution, solutionCode, solutionHtml, lang }) => ({
    id,
    section,
    sectionSlug,
    topic,
    type,
    difficulty,
    title,
    lang,
    skills,
    hasCode: Boolean(code?.trim()),
    hasFigure: Boolean(figures?.length),
    hasSolution: Boolean(solution?.trim() || solutionCode?.trim() || solutionHtml?.trim()),
  }));

export const getFacets = (slug: string): PracticeFacets => {
  const questions = getQuestions(slug);
  const sections = new Map<string, SectionInfo>();
  const types = new Map<string, number>();

  for (const q of questions) {
    const s = sections.get(q.sectionSlug);
    if (s) s.count++;
    else sections.set(q.sectionSlug, { slug: q.sectionSlug, name: q.section, count: 1 });
    types.set(q.type, (types.get(q.type) ?? 0) + 1);
  }

  return {
    sections: [...sections.values()],
    difficulties: DIFFICULTY_ORDER.filter((d) => questions.some((q) => q.difficulty === d)),
    types: [...types.entries()].toSorted((a, b) => b[1] - a[1]).map(([t]) => t),
  };
};

/** Hero numbers for a bank page: difficulty split when graded, else what the bank does have. */
export const getBankStats = (slug: string): BankStat[] => {
  const questions = getQuestions(slug);
  const { difficulties, sections, types } = getFacets(slug);
  if (difficulties.length)
    return difficulties.slice(0, 4).map((d) => ({
      value: String(questions.filter((q) => q.difficulty === d).length),
      label: d === "Interview Challenge" ? "Interview" : d,
    }));
  const count = (pred: (q: Question) => boolean) => String(questions.filter(pred).length);
  return [
    { value: String(questions.length), label: "Questions" },
    { value: String(sections.length), label: "Sections" },
    types.includes("Often asked")
      ? { value: count((q) => q.type === "Often asked"), label: "Often asked" }
      : types.length > 1
      ? { value: count((q) => q.type === types[0]), label: types[0] }
      : { value: count((q) => Boolean(q.code?.trim())), label: "Code samples" },
    // Answer-less banks show what they offer instead: questions with a reported company.
    questions.some((q) => q.solution?.trim() || q.solutionCode?.trim() || q.solutionHtml?.trim())
      ? { value: count((q) => Boolean(q.solution?.trim() || q.solutionCode?.trim() || q.solutionHtml?.trim())), label: "Worked solutions" }
      : { value: count((q) => Boolean(q.askedAt?.length)), label: "Company-reported" },
  ];
};

/** Previous / next question in id order, for the detail page's pager. */
export const getNeighbours = (slug: string, id: number) => {
  const questions = getQuestions(slug);
  const i = questions.findIndex((q) => q.id === id);
  return {
    prev: i > 0 ? questions[i - 1] : undefined,
    next: i >= 0 && i < questions.length - 1 ? questions[i + 1] : undefined,
  };
};
