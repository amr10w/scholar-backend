import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  bankPath,
  getBankInfo,
  getBankSlugs,
  getBankStats,
  getFacets,
  getNeighbours,
  getQuestion,
  getQuestions,
  getSummaries,
} from "./practice.data";

const PUBLIC = resolve(__dirname, "../../../public");

describe("banks", () => {
  it("lists every bank in hub order with their routes", () => {
    expect(getBankSlugs()).toEqual(["systemverilog", "analog", "silicondv", "silicondv-interview"]);
    expect(bankPath("analog")).toBe("/practice/analog");
    expect(getBankInfo("nope")).toBeUndefined();
    expect(getQuestions("nope")).toEqual([]);
  });

  it("keeps question ids per bank, so the same id can exist in both", () => {
    expect(getQuestion("systemverilog", 1)?.title).not.toBe(getQuestion("analog", 1)?.title);
    expect(getNeighbours("analog", 1)).toMatchObject({ prev: undefined, next: { id: 2 } });
  });

  it("keeps the SystemVerilog difficulty stats", () => {
    expect(getBankStats("systemverilog").map((s) => s.label)).toEqual(["Easy", "Medium", "Hard", "Interview"]);
  });
});

describe("analog bank", () => {
  const questions = getQuestions("analog");

  it("imports every numbered question in order, ungraded", () => {
    expect(questions).toHaveLength(111);
    expect(questions.map((q) => q.id)).toEqual(Array.from({ length: 111 }, (_, i) => i + 1));
    expect(getFacets("analog").difficulties).toEqual([]);
    expect(getBankStats("analog").map((s) => s.label)).toEqual(["Questions", "Sections", "Concept", "Worked solutions"]);
  });

  it("gives every question a real title, a problem and a figure that exists on disk", () => {
    for (const q of questions) {
      expect(q.title, `#${q.id}`).not.toMatch(/^Question \d+$/);
      expect(q.title.length, `#${q.id}`).toBeLessThanOrEqual(91);
      expect(q.problem.length, `#${q.id}`).toBeGreaterThan(20);
      expect(q.figures?.length, `#${q.id}`).toBeGreaterThan(0);
      for (const f of [...(q.figures ?? []), ...(q.solutionFigures ?? [])]) {
        expect(existsSync(resolve(PUBLIC, `.${f.src}`)), f.src).toBe(true);
        expect(f.width * f.height).toBeGreaterThan(0);
      }
    }
  });

  it("keeps solution figures out of the problem figures", () => {
    for (const q of questions) {
      expect(q.figures?.some((f) => /^solution/i.test(f.alt)), `#${q.id}`).toBe(false);
      if (q.solutionFigures?.length) expect(q.solution, `#${q.id}`).toBeTruthy();
    }
  });

  it("flags figures and solutions in the list summaries", () => {
    const s = getSummaries("analog");
    expect(s.every((q) => q.hasFigure && !q.hasCode)).toBe(true);
    expect(s.filter((q) => q.hasSolution)).toHaveLength(6);
  });
});
