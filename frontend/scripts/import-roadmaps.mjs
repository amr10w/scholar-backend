#!/usr/bin/env node
// Converts the draw.io course maps into the JSON the /roadmaps pages read.
//   npm run roadmaps:import                 # reads content/roadmaps/*.drawio
//   npm run roadmaps:import -- /some/dir    # or a folder holding the same file names
//
// The diagrams have no arrows; their meaning is in the layout, so this reads it geometrically:
//   - a large text cell                    -> a tier title ("Tier 1: Digital Logic Fundamentals")
//   - a light-blue box (#cce5ff)           -> that tier's frame, holding one lavender band per university
//   - a lavender band (#d0cee2)            -> one or more course rows; each row starts at a "... University" cell
//   - 190x24 coloured chips                -> topics (inside a band: covered by that course; outside: the tier legend)
//   - 320-wide text boxes inside a band    -> a syllabus outline ("Heading: item / item")
//   - <a href> inside any cell             -> a resource (Google Drive folder, YouTube playlist)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const srcDir = resolve(process.argv[2] ?? resolve(here, "../content/roadmaps"));
const outDir = resolve(here, "../src/features/roadmaps/data");

const ROADMAPS = [
  {
    slug: "digital-electronics",
    file: "Digital Electronics Road Map.drawio",
    title: "Digital Electronics",
    summary:
      "From logic gates to a verified ASIC: eight tiers mapped against the digital courses taught at Egyptian engineering faculties.",
    // Page-4 carries a stale copy of the verification tier; Page-8 is the real one.
    skipTiers: [{ page: "Page-4", title: /Digital Verification/ }],
  },
  {
    slug: "networks",
    file: "Networks_Roadmap.drawio",
    title: "Computer Networks",
    summary:
      "How each faculty teaches networking, which topics each course covers, and where to find its lectures and material.",
    // Page-2 is a coarser summary of Page-1.
    pages: ["Page-1"],
  },
];

// Spelling fixes for labels as they appear in the diagrams.
const FIXES = {
  "Arithmwtic Logic Unit": "Arithmetic Logic Unit",
  "Kharnaugh Map": "Karnaugh Map",
  "Instruction Level Parallelsim": "Instruction-Level Parallelism",
  "Hardware-Accerlerated Simulation/Emulation": "Hardware-Accelerated Simulation/Emulation",
  "SystemVerilogAssertions": "SystemVerilog Assertions",
  "HW/SW co-verification": "HW/SW Co-verification",
  "Instruction Set Architecture ISA": "Instruction Set Architecture",
  "Numbering System": "Numbering Systems",
  "verification vs. testing": "Verification vs. Testing",
  "verification vs. validation": "Verification vs. Validation",
  "Seuz University": "Suez University",
  "Qenna University": "Qena University",
  "FayoumUniversity": "Fayoum University",
  "Alazhar University": "Al-Azhar University",
  "BeniSuef University": "Beni-Suef University",
};

const decode = (s) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;|&#xa;|&#10;/g, (m) => (m === "&nbsp;" ? " " : "\n"))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");

const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, k, v]) => [k, decode(v)]));

/** Splits a cell's HTML label into clean text lines. */
const lines = (html) =>
  decode(
    html
      .replace(/%3CmxGraphModel%3E[\s\S]*/i, "") // a pasted diagram fragment left in one label
      .replace(/<br\s*\/?>|<\/(div|p|li)>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .split("\n")
    .map((l) => l.replace(/[\s ]+/g, " ").trim())
    .filter(Boolean);

const clean = (s) => {
  const t = s.replace(/[\s ]+/g, " ").trim();
  return FIXES[t] ?? t;
};

const fixUrl = (u) => {
  const second = u.indexOf("https://", 1);
  return (second > 0 ? u.slice(0, second) : u).trim();
};

const anchors = (html) =>
  [...decode(html).matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map(([, href, inner]) => {
    const url = fixUrl(href);
    const host = new URL(url).hostname.replace(/^www\./, "");
    return {
      label: clean(lines(inner).join(" ")),
      url,
      kind: host.includes("youtube") || host === "youtu.be" ? "youtube" : host.includes("drive.google") ? "drive" : "link",
    };
  });

const parsePage = (xml) =>
  [...xml.matchAll(/<mxCell\b([^>]*?)(\/>|>([\s\S]*?)<\/mxCell>)/g)]
    .map(([, head, , body = ""]) => {
      const a = attrs(head);
      const g = attrs(body.match(/<mxGeometry\b[^>]*>/)?.[0] ?? "");
      const style = a.style ?? "";
      return {
        id: a.id,
        vertex: a.vertex === "1",
        html: a.value ?? "",
        text: lines(a.value ?? "").join(" / "),
        shape: style.split(";")[0],
        fill: style.match(/fillColor=([^;]+)/)?.[1]?.toLowerCase() ?? null,
        x: Number(g.x ?? 0),
        y: Number(g.y ?? 0),
        w: Number(g.width ?? 0),
        h: Number(g.height ?? 0),
      };
    })
    .filter((c) => c.vertex);

const inside = (c, box) => c.x >= box.x - 1 && c.y >= box.y - 1 && c.x + c.w <= box.x + box.w + 1 && c.y + c.h <= box.y + box.h + 1;
const cy = (c) => c.y + c.h / 2;
const isChip = (c) => c.h <= 30 && c.w >= 150 && c.w <= 200 && c.text;
const isOutline = (c) => c.w >= 300 && c.w <= 340 && c.h > 120 && c.text;
const isCard = (c) => c.h >= 60 && c.h <= 100 && c.w >= 140 && c.w <= 300;
const TERM = /\b(first|second|third|fourth|fifth)\b.*\byear\b/i;

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const byPosition = (a, b) => a.x - b.x || a.y - b.y;
const uniq = (xs) => [...new Map(xs.map((x) => [x.toLowerCase(), x])).values()];

function parseCourse(card) {
  if (!card) return { title: null, instructors: [] };
  const text = clean(lines(card.html).join(" "));
  // "Logic Circuitsby / Dr. X", "Networks by Dr. X and Dr. Y"
  const m = text.match(/^(.*?)\s*\bby\b\s*(.*)$/i) ?? text.match(/^(.*?)by\s*((?:Dr|Prof|Eng)\.?.*)$/i);
  const title = clean(m ? m[1] : text);
  const instructors = m
    ? m[2]
        .split(/\s+and\s+/i)
        .map(clean)
        .filter(Boolean)
    : [];
  return { title: title || null, instructors };
}

function parseOutline(cell) {
  const [first = "", ...rest] = lines(cell.html);
  const [heading, ...tail] = first.split(":");
  const items = [tail.join(":"), ...rest].map(clean).filter(Boolean);
  return { heading: clean(heading), items };
}

function convertPage(cells, pageName, cfg, warn) {
  const titles = cells.filter((c) => c.shape === "text" && c.text);
  const frames = cells.filter((c) => c.fill === "#cce5ff" && !c.text);
  const bands = cells.filter((c) => c.fill === "#d0cee2" && !c.text);

  // Each frame belongs to the nearest title above it.
  const frameTitle = new Map(
    frames.map((f) => {
      const t = titles
        .filter((t) => t.y < f.y)
        .toSorted((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
      return [f, t];
    }),
  );

  const tiers = [];
  for (const title of titles) {
    const label = clean(title.text);
    if (cfg.skipTiers?.some((s) => s.page === pageName && s.title.test(label))) continue;
    const myFrames = frames.filter((f) => frameTitle.get(f) === title);
    const myBands = bands.filter((b) => myFrames.some((f) => inside(b, f)));
    const frameBox = myFrames[0];

    // Legend: chips outside every band, closest to this title's frame.
    const legendChips = cells.filter(
      (c) =>
        isChip(c) &&
        !bands.some((b) => inside(c, b)) &&
        frameBox &&
        c.y < frameBox.y &&
        frameBox.y - c.y < 400 &&
        c.x >= frameBox.x - 50 &&
        c.x <= frameBox.x + frameBox.w + 300,
    );

    const courses = [];
    for (const band of myBands) {
      const members = cells.filter((c) => c !== band && inside(c, band));
      const anchorsInBand = members.filter((c) => isCard(c) && /universit/i.test(c.text)).toSorted((a, b) => a.y - b.y);
      if (!anchorsInBand.length) {
        warn(`${pageName}: band at ${band.x},${band.y} has no university cell`);
        continue;
      }
      const rows = anchorsInBand.map((u) => ({ u, cards: [], chips: [], outlines: [] }));
      const nearestRow = (c) => rows.toSorted((a, b) => Math.abs(cy(a.u) - cy(c)) - Math.abs(cy(b.u) - cy(c)))[0];
      for (const c of members) {
        if (rows.some((r) => r.u === c)) continue;
        if (isChip(c)) nearestRow(c).chips.push(c);
        else if (isOutline(c)) nearestRow(c).outlines.push(c);
        else if (isCard(c) && c.text) nearestRow(c).cards.push(c);
      }
      for (const row of rows) {
        const cards = row.cards.toSorted(byPosition);
        const term = cards.find((c) => TERM.test(c.text));
        const linked = cards.filter((c) => c !== term && anchors(c.html).length);
        const course = cards.find(
          (c) => c !== term && !linked.includes(c) && !/^(google drive|to be added)$/i.test(c.text) && c.x > row.u.x,
        );
        const { title: courseTitle, instructors } = parseCourse(course);
        const resources = [course, ...linked].filter(Boolean).flatMap((c) => anchors(c.html));
        courses.push({
          university: clean(row.u.text),
          term: term ? clean(term.text.replace(/ \/ /g, " ")) : null,
          title: courseTitle,
          instructors,
          topics: uniq(row.chips.toSorted(byPosition).map((c) => clean(c.text))),
          outline: row.outlines.toSorted((a, b) => a.y - b.y || a.x - b.x).map(parseOutline),
          resources: [...new Map(resources.map((r) => [r.url, r])).values()],
        });
      }
    }

    const number = Number(label.match(/^Tier\s*(\d+)/i)?.[1] ?? tiers.length + 1);
    const name = clean(label.replace(/^Tier\s*\d+\s*:\s*/i, ""));
    const covered = courses.flatMap((c) => c.topics);
    tiers.push({
      number,
      slug: slugify(name),
      title: name,
      // Legend order first, then any topic only seen inside a course row.
      topics: uniq([...legendChips.toSorted(byPosition).map((c) => clean(c.text)), ...covered]),
      courses,
    });
  }
  return tiers;
}

let failed = false;
for (const cfg of ROADMAPS) {
  const warnings = [];
  const warn = (m) => warnings.push(m);
  const xml = readFileSync(resolve(srcDir, cfg.file), "utf8");
  const tiers = [];
  for (const [, head, body] of xml.matchAll(/<diagram\b([^>]*)>([\s\S]*?)<\/diagram>/g)) {
    const name = attrs(head).name;
    if (cfg.pages && !cfg.pages.includes(name)) continue;
    tiers.push(...convertPage(parsePage(body), name, cfg, warn));
  }
  tiers.sort((a, b) => a.number - b.number);
  const seen = new Set();
  for (const t of tiers) {
    if (seen.has(t.slug)) {
      warn(`duplicate tier slug ${t.slug}`);
      failed = true;
    }
    seen.add(t.slug);
    if (!t.courses.length) warn(`tier ${t.number} "${t.title}" has no courses`);
  }
  const out = { slug: cfg.slug, title: cfg.title, summary: cfg.summary, source: cfg.file, tiers };
  writeFileSync(resolve(outDir, `${cfg.slug}.json`), JSON.stringify(out, null, 1) + "\n");
  const courses = tiers.reduce((n, t) => n + t.courses.length, 0);
  console.log(`${cfg.slug}: ${tiers.length} tiers, ${courses} courses -> data/${cfg.slug}.json`);
  for (const w of warnings) console.warn(`  ! ${w}`);
}
if (failed) process.exit(1);
