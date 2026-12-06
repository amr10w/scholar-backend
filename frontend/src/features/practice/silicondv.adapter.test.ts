import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import upstream from "../../../vendor/silicondv/practice/data/problems.json";
import {
  SILICONDV_CREDIT,
  fromSiliconDV,
  htmlText,
  interviewFromSiliconDV,
  sdvNumericId,
  type SdvData,
} from "./silicondv.adapter";

const base = {
  tracks: [{ id: "sva", title: "SVA and Assertions" }],
  problems: [
    {
      id: "sva-b1",
      track: "sva",
      level: "beginner",
      num: "1.1",
      title: "One hot check",
      statement: " Write it. ",
      starter: "module m; endmodule",
      solution: "assert property (p);",
      solution_kind: "code",
      details: "Why it works.",
      example: "cycle 3 -> OK",
      constraints: ["On posedge clk."],
      hints: ["Use $onehot."],
      takeaway: "One line lesson.",
      quiz: [
        { q: "Pick B", choices: ["a", "b"], answer: 1, why: " Because. " },
        { q: "Broken", choices: ["a", "b"], answer: 5 },
      ],
    },
  ],
} satisfies SdvData;

describe("sdvNumericId", () => {
  it("packs track and position into a stable number", () => {
    expect(sdvNumericId("1.1")).toBe(101);
    expect(sdvNumericId("2.13")).toBe(213);
  });
  it("rejects anything else", () => {
    expect(sdvNumericId("1")).toBeNull();
    expect(sdvNumericId("a.b")).toBeNull();
    expect(sdvNumericId("1.100")).toBeNull();
  });
});

describe("fromSiliconDV", () => {
  it("maps a code problem, keeping the solution as code and crediting the author", () => {
    const [q] = fromSiliconDV(base);
    expect(q).toMatchObject({
      id: 101,
      section: "SVA and Assertions",
      sectionSlug: "sva",
      subtopic: "Beginner",
      type: "Coding",
      difficulty: "Easy",
      code: "module m; endmodule",
      problem: "Write it.",
      solutionCode: "assert property (p);",
      solution: "Why it works.\n\nExample:\ncycle 3 -> OK",
      notes: "One line lesson.",
      credit: SILICONDV_CREDIT,
    });
  });

  it("puts a prose solution ahead of its explanation", () => {
    const [q] = fromSiliconDV({
      ...base,
      problems: [{ ...base.problems[0], solution_kind: "keypoints", solution: "Key points: 1. A" }],
    });
    expect(q.solutionCode).toBeNull();
    expect(q.type).toBe("Design");
    expect(q.solution).toMatch(/^Key points: 1\. A\n\nWhy it works\./);
  });

  it("skips problems with unusable or duplicate numbers", () => {
    const qs = fromSiliconDV({
      ...base,
      problems: [base.problems[0], { ...base.problems[0], id: "dup" }, { ...base.problems[0], num: "x" }],
    });
    expect(qs).toHaveLength(1);
  });

  it("converts every upstream problem with a unique id", () => {
    const data = upstream as SdvData;
    const qs = fromSiliconDV(data);
    expect(qs).toHaveLength(data.problems.length);
    expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
    expect(qs.every((q) => q.difficulty && q.problem && q.credit)).toBe(true);
  });
});

describe("quiz mapping", () => {
  it("keeps well-formed items and drops ones whose answer doesn't exist", () => {
    const [q] = fromSiliconDV(base);
    expect(q.quiz).toEqual([{ question: "Pick B", choices: ["a", "b"], answer: 1, why: "Because." }]);
  });

  it("brings over every upstream quiz item", () => {
    const data = upstream as SdvData;
    const total = data.problems.reduce((n, p) => n + (p.quiz?.length ?? 0), 0);
    expect(fromSiliconDV(data).reduce((n, q) => n + (q.quiz?.length ?? 0), 0)).toBe(total);
  });
});

describe("htmlText", () => {
  it("strips tags, decodes entities and collapses whitespace", () => {
    expect(htmlText("<p>A &amp; B&#39;s\n  <em>x</em> &#x2192; &lt;y&gt;</p>")).toBe("A & B's x → <y>");
    expect(htmlText("With <code>|-&gt;</code>, same cycle")).toBe("With `|->`, same cycle");
  });
});

const fixture = `
<section class="question-group" id="iq-sv"><div class="question-group-head"><span>01 / 01</span><h3 id="t">SystemVerilog</h3></div>
  <article class="interview-question">
    <h4>Blocking or nonblocking?</h4>
    <div class="answer-copy"><p>First &amp; main.</p><p>Second.</p><div class="answer-notes"><div class="answer-note"><strong>Common follow up</strong>What about tasks?</div><div class="answer-note"><strong>Mistake candidates make</strong>Mixing them.</div></div><p class="interview-tip"><strong>Interview tip:</strong> say why.</p></div>
  </article>
</section>
<section class="section page-panel" id="interview" data-page="interview"><div class="answer-set">
  <details><summary>Assertion or scoreboard?</summary><div class="answer"><p>Both.</p></div></details>
</div><nav class="guide-jump"></nav></section>`;

describe("interviewFromSiliconDV", () => {
  it("maps grouped questions with answer, follow-up, mistake and tip", () => {
    const [q, quick] = interviewFromSiliconDV(fixture);
    expect(q).toMatchObject({
      id: 101,
      section: "SystemVerilog",
      sectionSlug: "systemverilog",
      type: "Interview",
      title: "Blocking or nonblocking?",
      solution: "First & main.\n\nSecond.\n\nCommon follow-up: What about tasks?",
      mistakes: ["Mixing them."],
      notes: "Say why.",
      credit: SILICONDV_CREDIT,
    });
    expect(quick).toMatchObject({ id: 201, section: "Quick answers", title: "Assertion or scoreboard?", solution: "Both." });
  });

  it("finds all 14 grouped and 5 quick questions on the real page", () => {
    // Pinned on purpose: if upstream markup changes, this fails instead of silently losing questions.
    const qs = interviewFromSiliconDV(readFileSync("vendor/silicondv/index.html", "utf8"));
    expect(qs.filter((q) => q.section !== "Quick answers")).toHaveLength(14);
    expect(qs.filter((q) => q.section === "Quick answers")).toHaveLength(5);
    expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
    expect(qs.every((q) => q.title && q.solution && !/<\/?[a-z][^>]*>/i.test(q.solution))).toBe(true);
  });
});
