#!/usr/bin/env node
// Imports the Arabic software-testing (QA) interview guide, a self-contained HTML page,
// into the practice feature.
//   npm run practice:import-qa -- /path/to/qa-interview-guide.html
// Writes src/features/practice/data/qa.json (Question[] shape, see practice.type.ts).
// Answers keep their lists, tables and code as HTML, reduced to a small allowlist of
// tags with every attribute removed, so the page can render them safely.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = process.argv[2];
if (!src) {
  console.error("usage: npm run practice:import-qa -- <qa-interview-guide.html>");
  process.exit(1);
}
const OUT_JSON = resolve(here, "../src/features/practice/data/qa.json");
const html = readFileSync(resolve(src), "utf8");

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
    e[0] === "#"
      ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
      : (ENTITIES[e.toLowerCase()] ?? m),
  );
const text = (s) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

const ALLOWED = new Set(["p", "b", "strong", "i", "em", "ul", "ol", "li", "table", "thead", "tbody", "tr", "th", "td", "pre", "code", "br", "blockquote"]);

/** Allowlisted tags only, no attributes. The guide's "say this" and tip callouts become blockquotes. */
const sanitize = (s) =>
  s
    .replace(/<p class="(say|tip)">([\s\S]*?)<\/p>/g, "<blockquote>$2</blockquote>")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<(\/?)([a-z0-9]+)\b[^>]*>/gi, (_, close, tag) => {
      const t = tag.toLowerCase();
      return ALLOWED.has(t) ? `<${close}${t}>` : "";
    })
    .replace(/\n{2,}/g, "\n")
    .trim();

// Parts whose heading has no English name.
const TOPIC_NAMES = { 9: "Scenarios & HR" };

const questions = [];
const parts = [...html.matchAll(/<section class="part" id="p(\d+)"[^>]*>([\s\S]*?)<\/section>/g)];
for (const [, partNo, body] of parts) {
  // "الجزء الأول: Manual Testing" -> "Manual Testing" (the English name is in the .ltr span).
  const head = /<h2>([\s\S]*?)<\/h2>/.exec(body)?.[1] ?? "";
  const topic = TOPIC_NAMES[partNo] ?? text(/<span class="ltr">([\s\S]*?)<\/span>/.exec(head)?.[1] ?? head.replace(/^[^:]*:/, ""));

  // Walk section headings and questions in document order.
  let section = topic;
  let sectionNo = 0;
  for (const m of body.matchAll(/<h3 class="sec">([\s\S]*?)<\/h3>|<article class="q">([\s\S]*?)<\/article>/g)) {
    if (m[1] !== undefined) {
      section = text(m[1]).replace(/^\d+\.\s*/, "");
      sectionNo++;
      continue;
    }
    const q = m[2];
    const h4 = /<h4>([\s\S]*?)<\/h4>/.exec(q)?.[1] ?? "";
    // Numbering restarts in every part, so the id packs both: part 3, question 7 -> 307.
    const n = Number(text(/<span class="n">([\s\S]*?)<\/span>/.exec(h4)?.[1] ?? ""));
    const id = n > 0 && n < 100 ? Number(partNo) * 100 + n : 0;
    const title = text(h4.replace(/<span class="n">[\s\S]*?<\/span>/, ""));
    if (!id || !title) throw new Error(`question without number or title in part ${partNo}`);
    questions.push({
      id,
      section,
      sectionSlug: `p${partNo}-s${sectionNo}`,
      topic,
      subtopic: "",
      type: "Interview",
      difficulty: null,
      title,
      code: null,
      problem: title,
      requirements: [],
      constraints: [],
      skills: [],
      hints: [],
      mistakes: [],
      notes: "",
      solution: null,
      solutionHtml: sanitize(q.replace(/<h4>[\s\S]*?<\/h4>/, "")),
      lang: "ar",
    });
  }
}

const ids = new Set(questions.map((q) => q.id));
if (ids.size !== questions.length) throw new Error("duplicate question numbers");
writeFileSync(OUT_JSON, JSON.stringify(questions, null, 1) + "\n");
console.log(`${questions.length} questions in ${new Set(questions.map((q) => q.sectionSlug)).size} sections -> ${OUT_JSON}`);
