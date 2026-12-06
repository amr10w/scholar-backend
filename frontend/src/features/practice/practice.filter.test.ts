import { describe, expect, it } from "vitest";
import {
  EMPTY_FILTERS,
  filterQuestions,
  filtersFromParams,
  filtersToQuery,
  type PracticeFilters,
} from "./practice.filter";
import type { QuestionSummary } from "./practice.type";

const q = (over: Partial<QuestionSummary>): QuestionSummary => ({
  id: 1,
  section: "Basics of SystemVerilog",
  sectionSlug: "basics",
  topic: "Data Types",
  type: "Code Writing",
  difficulty: "Easy",
  title: "Untitled",
  hasCode: false,
  hasFigure: false,
  hasSolution: false,
  skills: [],
  ...over,
});

const bank = [
  q({ id: 1, title: "The Uninitialized Read", topic: "2-State vs 4-State Types", skills: ["default initialization"] }),
  q({ id: 2, title: "Mailbox Deadlock", sectionSlug: "advanced", difficulty: "Hard", type: "Find the Bug" }),
  q({ id: 3, title: "Constraint Solver Order", sectionSlug: "rand", difficulty: "Medium" }),
];

const ids = (f: Partial<PracticeFilters>, solved = new Set<number>()) =>
  filterQuestions(bank, { ...EMPTY_FILTERS, ...f }, solved).map((x) => x.id);

describe("filterQuestions", () => {
  it("returns everything with empty filters", () => {
    expect(ids({})).toEqual([1, 2, 3]);
  });

  it("matches every search term across title, topic and skills, case-insensitively", () => {
    expect(ids({ search: "uninitialized" })).toEqual([1]);
    expect(ids({ search: "4-state DEFAULT" })).toEqual([1]);
    expect(ids({ search: "deadlock initialization" })).toEqual([]);
  });

  it("finds a question by #id", () => {
    expect(ids({ search: "#3" })).toEqual([3]);
  });

  it("combines section, difficulty and type", () => {
    expect(ids({ section: "advanced" })).toEqual([2]);
    expect(ids({ difficulty: "Medium" })).toEqual([3]);
    expect(ids({ type: "Find the Bug", difficulty: "Easy" })).toEqual([]);
  });

  it("splits by solved status", () => {
    const solved = new Set([2]);
    expect(ids({ solved: "solved" }, solved)).toEqual([2]);
    expect(ids({ solved: "todo" }, solved)).toEqual([1, 3]);
  });
});

describe("filter URL round-trip", () => {
  it("survives toQuery -> fromParams", () => {
    const f: PracticeFilters = {
      search: "mailbox",
      section: "advanced",
      difficulty: "Interview Challenge",
      type: "Find the Bug",
      solved: "todo",
    };
    expect(filtersFromParams(new URLSearchParams(filtersToQuery(f)))).toEqual(f);
  });

  it("omits defaults and ignores junk status", () => {
    expect(filtersToQuery(EMPTY_FILTERS)).toBe("");
    expect(filtersFromParams(new URLSearchParams("status=bogus")).solved).toBe("all");
  });
});
