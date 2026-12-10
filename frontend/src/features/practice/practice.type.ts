export type Difficulty = "Easy" | "Medium" | "Hard" | "Interview Challenge";

/** A multiple-choice check shown under a question. */
export interface QuizItem {
  question: string;
  choices: string[];
  /** Index into choices. */
  answer: number;
  /** Why the answer is right, shown once the reader has picked. */
  why: string;
}

export interface Figure {
  src: string; // under /public
  width: number;
  height: number;
  alt: string;
}

/** Where an answer-less question was asked or discussed. */
export interface QuestionSource {
  kind: "web" | "pdf" | "linkedin";
  site: string;
  title: string;
  url: string;
}

export interface Question {
  id: number;
  section: string;
  sectionSlug: string;
  topic: string;
  subtopic: string;
  type: string;
  /** null when the source bank doesn't grade its questions. */
  difficulty: Difficulty | null;
  title: string;
  code: string | null;
  problem: string;
  requirements: string[];
  constraints: string[];
  skills: string[];
  hints: string[];
  mistakes: string[];
  notes: string;
  /** Circuit diagrams etc. shown with the problem. */
  figures?: Figure[];
  /** Worked solution, hidden behind a reveal. */
  solution?: string | null;
  /** Worked solution that is code: shown in a code block under the prose solution. */
  solutionCode?: string | null;
  solutionFigures?: Figure[];
  /** Worked solution as HTML (lists, tables, code), already reduced to safe tags by its importer. */
  solutionHtml?: string | null;
  /** Language of the question text when it isn't English, e.g. "ar"; sets direction too. */
  lang?: string;
  /** Multiple-choice checks on this question's concepts. */
  quiz?: QuizItem[];
  /** Original author of the question when it isn't the bank's author. */
  credit?: string | null;
  /** Companies the question was reported at. */
  askedAt?: string[];
  /** Pages, PDFs and posts that ask or answer it. */
  sources?: QuestionSource[];
}

/** The slice of a question the list page needs — keeps the client payload small. */
export type QuestionSummary = Pick<
  Question,
  "id" | "section" | "sectionSlug" | "topic" | "type" | "difficulty" | "title" | "lang"
> & { hasCode: boolean; hasFigure: boolean; hasSolution: boolean; skills: string[] };

export interface SectionInfo {
  slug: string;
  name: string;
  count: number;
}

export interface PracticeFacets {
  sections: SectionInfo[];
  difficulties: Difficulty[];
  types: string[];
}

/** A question bank as listed on the hub; the questions themselves stay server-side. */
export interface BankInfo {
  slug: string;
  name: string;
  /** Short line for the hub card and page metadata. */
  description: string;
  /** Where the questions come from, shown on the bank page. */
  source: string;
  count: number;
  sections: number;
}

export interface BankStat {
  value: string;
  label: string;
}

/** Right-to-left scripts need an explicit direction: "auto" goes wrong when an answer opens with an English term. */
export const textDir = (lang?: string) => (lang && ["ar", "fa", "he", "ur"].includes(lang) ? "rtl" : undefined);
