#!/usr/bin/env node
// Imports the "Digital IC Interview Questions" page, a self-contained HTML page, into the
// practice feature.
//   npm run practice:import-digital-ic -- /path/to/Digital_IC_Interview_Questions_share.html
// Writes src/features/practice/data/digital-ic.json (Question[] shape, see practice.type.ts).
// The page lists questions without answers; each keeps the links to the PDFs, web pages and
// LinkedIn posts it came from, the companies it was reported at, and whether it is often asked.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = process.argv[2];
if (!src) {
  console.error("usage: npm run practice:import-digital-ic -- <Digital_IC_Interview_Questions.html>");
  process.exit(1);
}
const OUT_JSON = resolve(here, "../src/features/practice/data/digital-ic.json");
const html = readFileSync(resolve(src), "utf8");

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
    e[0] === "#"
      ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
      : (ENTITIES[e.toLowerCase()] ?? m),
  );
const text = (s) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const KINDS = { web: "web", pdf: "pdf", li: "linkedin" };
const TRACKS = { D: "Design", V: "Verification", S: "Scripting & tools" };

const questions = [];
// Topic views only (D1..D10, V1..V7, S1): the company sets repeat questions already listed under a topic.
const views = [...html.matchAll(/<section class="view" id="v-([DVS]\d+)" data-sec="\1" data-title="([^"]*)"[^>]*>([\s\S]*?)<\/section>\s*(?=<section class="view"|<\/main>)/g)];
for (const [, code, rawTitle, body] of views) {
  const section = decode(rawTitle);
  const items = body.split('<li class="q">').slice(1);
  for (const item of items) {
    const title = text(/<p class="t">([\s\S]*?)<\/p>/.exec(item)?.[1] ?? "");
    if (!title) throw new Error(`question without text in ${code}`);
    const sources = [...item.matchAll(/<a class="s (web|pdf|li)" href="([^"]+)"[^>]*title="([^"]*)"[^>]*><b>([\s\S]*?)<\/b>([\s\S]*?)<\/a>/g)].map(
      // PDF links carry their name in the link text; web pages and posts in the (untruncated) title.
      ([, kind, url, t, site, label]) => ({
        kind: KINDS[kind],
        site: kind === "pdf" ? "PDF" : kind === "li" ? "LinkedIn" : text(site),
        title: kind === "pdf" ? text(label) : decode(t).replace(/^LinkedIn post: /, ""),
        url: decode(url),
      }),
    );
    const companies = [...item.matchAll(/<span class="tag co">([^<]*)<\/span>/g)].map((m) => decode(m[1]));
    questions.push({
      // Numbered in page order across all topics.
      id: questions.length + 1,
      section,
      sectionSlug: code.toLowerCase(),
      topic: TRACKS[code[0]],
      subtopic: "",
      type: item.includes('class="tag often"') ? "Often asked" : "Interview",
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
      ...(companies.length ? { askedAt: companies } : {}),
      sources,
    });
  }
}

if (questions.length === 0) throw new Error("no questions found; has the page layout changed?");
writeFileSync(OUT_JSON, JSON.stringify(questions) + "\n");
console.log(`${questions.length} questions in ${views.length} sections -> ${OUT_JSON}`);
