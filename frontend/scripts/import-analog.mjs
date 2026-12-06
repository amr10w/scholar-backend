#!/usr/bin/env node
// Imports the analog interview question bank (a self-contained HTML export of LinkedIn posts)
// into the practice feature.
//   npm run practice:import-analog -- /path/to/analog_interview_questions.html
// Writes:
//   src/features/practice/data/analog.json   questions (Question[] shape, see practice.type.ts)
//   public/practice/analog/q<n>-<k>.jpg      the circuit figures, decoded from inline base64
// "Other posts" in the export (job posts, articles) are not questions and are skipped.
// Re-running is idempotent: the figure folder is rebuilt from scratch.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = process.argv[2];
if (!src) {
  console.error("usage: npm run practice:import-analog -- <analog_interview_questions.html>");
  process.exit(1);
}
const OUT_JSON = resolve(here, "../src/features/practice/data/analog.json");
const FIG_DIR = resolve(here, "../public/practice/analog");
const FIG_URL = "/practice/analog";

const html = readFileSync(resolve(src), "utf8");

// ---------------------------------------------------------------- text helpers

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
    e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENTITIES[e] ?? m),
  );

/** Block HTML (<p>, <br>) → plain text with "\n\n" between paragraphs and "\n" for line breaks. */
const toText = (h) =>
  decode(
    h
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>\s*/gi, "\n\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const between = (s, open, close) => {
  const i = s.indexOf(open);
  if (i < 0) return null;
  const j = s.indexOf(close, i + open.length);
  return j < 0 ? null : s.slice(i + open.length, j);
};

// ---------------------------------------------------------------- classification

/** Hand-written titles where the post has no usable heading or question sentence. */
const TITLES = {
  1: "Poles, zeros and low/high-frequency gain by inspection",
  2: "Maximum symmetrical output swing of a PMOS amplifier",
  3: "Input signal swing limits of a PMOS amplifier",
  10: "Steady-state node voltages in a MOS switch chain (NXP)",
  12: "Steady-state node voltages in a pass-transistor chain",
  13: "Steady-state node voltages with two inputs",
  16: "Steering current through a differential pair's tail",
  17: "Differential gain of a pair with mismatched W/L",
  18: "5T OTA gain with mismatched input transistors",
  20: "When can a differential pair's tail node be grounded?",
  21: "Gain with ideal current-source loads (λ > 0)",
  22: "Poles and zeros of Adm, Acm and CMRR",
  23: "Differential pair output for two sinusoidal inputs",
  25: "Steady-state voltages in pass-transistor logic",
  26: "Op-amp with a MOSFET in the loop: DC and AC voltages",
  28: "Op-amp driving a source-degenerated MOSFET: node voltages",
  31: "Output resistance of a current mirror",
  32: "Poles and zeros of a common-gate amplifier",
  36: "Op-amp with an NMOS feedback element: DC and small-signal output",
  38: "How initial conditions create temporary zeros",
  39: "Ways to build a given first-order step response",
  40: "Step response of inverting op-amp integrator circuits",
  42: "Stacked NMOS pair: ID and Vout versus Vin",
  44: "Two op-amps with NMOS devices: bias point analysis",
  47: "How CS amplifier gain scales with ID, W/L and Vov",
  54: "Differential gain and tail current of a degenerated pair",
  59: "Class-B output stage in negative feedback",
  63: "Phase margin of a single-pole loop after adding a pole",
  65: "Dominant-pole compensation for a three-pole loop",
  66: "Loop gain and phase-margin constraint of a feedback amplifier",
  71: "Two-stage op-amp in unity feedback: loop gain and UGF",
  72: "Phase margin and bandwidth of an inverting amplifier versus R2",
  73: "Poles and zeros with CL >> C2 >> C1",
  75: "Input impedance two ways: poles/zeros and loop gain",
  76: "Differential amplifier in feedback: loop gain and unity-gain frequency",
  77: "Node-by-node analysis of a 5T OTA",
  78: "Gain of a 5T OTA with and without tail output resistance",
  79: "Single-ended and differential gain of a 5T OTA",
  81: "PSRR+ and PSRR− of a two-stage op-amp in unity feedback",
  82: "Op-amp output and load current across operating regions",
  83: "Output current, resistance and swing of a current mirror",
  84: "Sizing a current mirror for Io = Iref and 2·Iref",
  85: "Low-voltage, high-swing cascode current mirror (Intel)",
  93: "Correct topology for constant-gm and PTAT bias circuits (Intel, TI)",
  96: "Stability of a constant-gm bias circuit with an off-chip resistor (Intel)",
  104: "NMOS versus PMOS LDO",
  105: "PMOS LDO output impedance and PSR versus frequency",
  106: "PMOS LDO with off-chip capacitor ESR and ESL",
  107: "LDO / linear regulator concept questions",
  108: "Designing a PMOS LDO: pass device, divider and output pole",
  111: "PMOS stage: sizing, output swing and input for Vout = 1.5 V",
};

// First match wins, so specific subjects come before generic ones ("gain", "amplifier").
// Matched against the question and solution text only: every post's hashtag block repeats
// the same boilerplate (#poles #zeros #vlsi ...), which would put everything in one section.
const SECTIONS = [
  ["References, bias & regulators", /bandgap|\bldo\b|regulator|\bptat\b|\bctat\b|voltage reference|constant[- ]gm|beta multiplier|self[- ]bias/i],
  ["Data converters & switched capacitor", /\badc\b|\bdac\b|switched[- ]capacitor|sample[- ]and[- ]hold|comparator|sampling/i],
  ["Noise", /\bnoise\b/i],
  ["Op-amps & feedback", /op[- ]?amp|operational amplifier|\bota\b|feedback|loop gain|two[- ]stage|folded cascode/i],
  ["Frequency response & stability", /\bpoles?\b|\bzeros?\b|miller|compensation|phase margin|bandwidth|frequency|unity[- ]gain|stability/i],
  ["Differential pairs", /differential|\bcmrr\b|common[- ]mode|diff(?:erential)? pair/i],
  ["Current mirrors", /current mirror|mirror|current source|\bbias/i],
  ["Single-stage amplifiers", /single[- ]stage|common[- ]source|common[- ]drain|common[- ]gate|source follower|cascode|voltage follower|\bfvf\b|amplifier|gain/i],
  ["MOSFET fundamentals", /./],
];

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** The title decides when it names a subject; otherwise the full text does. */
const sectionOf = (title, text) =>
  (SECTIONS.slice(0, -1).find(([, re]) => re.test(title)) ?? SECTIONS.find(([, re]) => re.test(text)))[0];

// "Given: VDD = 1.8 V" style values mean the reader has to compute something.
const NUMERIC = /=\s*[-−]?\s*\d[\d.]*\s*(?:[kmMµunpG]|meg)?\s*(?:V|A|Ω|ohm|F|Hz|W|V\/V|A\/V)/;

const ASK = /^(?:find|determine|calculate|compute|derive|what|why|how|which|explain|estimate|design|sketch|draw|plot|is|are|does|do|can|will|should|identify|obtain|compare|choose|match|use)\b/i;

// Section labels inside a post ("Given", "Questions", ...) and lines that are data, not prose.
const LABEL = /^(?:given(?: data| conditions?| parameters)?|questions?|problem|tasks?|assumptions?|circuit (?:details|parameters)|inputs?|bias|nodes|parameters|note|notes)\s*:?$/i;
const DATA = /[=→]|^[•–\-*]/;
const PREFIX = /^(?:[\p{L}&,\s]+ )?interview questions?(?: on)?\s*[:|–-]?\s*|^analog circuit (?:design )?(?:challenge|interview questions?(?: on)?)\s*[:|–-]?\s*/iu;
const ENUM = /^(?:\(?[a-z0-9]{1,3}\)|\d+[.)]|\d️⃣|objective:|problem:|question:)\s*/iu;

const clean = (line) =>
  line
    .replace(/^[^\p{L}\p{N}(]+/u, "") // emoji, bullets
    .replace(PREFIX, "")
    .replace(/^\((.*)\)$/, "$1")
    .replace(ENUM, "")
    .replace(/[.:;,]+$/, "")
    .trim();

const shorten = (t) => {
  t = t.replace(/\s+/g, " ");
  if (t.length > 90) t = `${t.slice(0, 87).replace(/\s+\S*$/, "")}…`;
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/**
 * A short title from the question itself: the post's heading line when it has one
 * ("Bandgap Reference Circuit"), else its first "ask" sentence ("Determine the poles ...").
 * Posts where neither works get a hand-written title in TITLES.
 */
function titleOf(problem, n) {
  if (TITLES[n]) return TITLES[n];
  const lines = problem
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !/^\(?📌|correction/i.test(l) && !LABEL.test(clean(l) || l));
  const prose = lines.filter((l) => !DATA.test(l.replace(/^[^\p{L}\p{N}(]+/u, "")));

  const head = prose[0] ? clean(prose[0]) : "";
  if (head.split(/\s+/).length >= 2 && head.length <= 80 && !/[.?!]$/.test(prose[0]) && !ASK.test(head)) return shorten(head);

  for (const l of prose)
    for (const sentence of l.split(/(?<=[.?!])\s+/)) {
      const c = clean(sentence);
      if (ASK.test(c)) return shorten(c);
    }
  return shorten(head || `Question ${n}`);
}

/** Width/height from a JPEG's start-of-frame marker (no image library needed). */
function jpegSize(buf) {
  for (let i = 2; i < buf.length - 9; ) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  return null;
}

// ---------------------------------------------------------------- parse

const articles = [...html.matchAll(/<article class="card" id="q-(\d+)"[^>]*>([\s\S]*?)<\/article>/g)];
if (!articles.length) throw new Error(`${src}: no question cards found (expected <article class="card" id="q-N">)`);

rmSync(FIG_DIR, { recursive: true, force: true });
mkdirSync(FIG_DIR, { recursive: true });

let figureCount = 0;
let bytes = 0;
const questions = articles.map(([, num, body]) => {
  const n = Number(num);
  const problem = toText(between(body, '<div class="card-b">', '</div><div class="figs">') ?? between(body, '<div class="card-b">', "</div>") ?? "");
  const solHtml = between(body, '<div class="sol-body">', "</div></details>");
  const solution = solHtml ? toText(solHtml) : null;
  const credit = body.match(/<span class="chip"[^>]*>Credit:\s*([^<]+)<\/span>/)?.[1]?.trim() ?? null;

  const images = [...body.matchAll(/<img src="data:image\/jpeg;base64,([^"]+)" alt="([^"]*)"/g)].map(([, b64, alt], k) => {
    const file = `q${n}-${k + 1}.jpg`;
    const buf = Buffer.from(b64, "base64");
    writeFileSync(resolve(FIG_DIR, file), buf);
    figureCount++;
    bytes += buf.length;
    const size = jpegSize(buf);
    if (!size) throw new Error(`Q${n}: figure ${k + 1} is not a readable JPEG`);
    return { src: `${FIG_URL}/${file}`, ...size, alt: decode(alt) || `Figure ${k + 1} for question ${n}` };
  });

  const title = titleOf(problem, n);
  // Figures the export labels "Solution for Qn" belong behind the solution reveal.
  const figures = images.filter((f) => !/^solution/i.test(f.alt));
  const solutionFigures = images.filter((f) => /^solution/i.test(f.alt));

  const section = sectionOf(title, `${problem}\n${solution ?? ""}`);
  return {
    id: n,
    section,
    sectionSlug: slugify(section),
    topic: section,
    subtopic: "",
    type: NUMERIC.test(problem) ? "Numerical" : "Concept",
    difficulty: null,
    title,
    code: null,
    problem,
    requirements: [],
    constraints: [],
    skills: [],
    hints: [],
    mistakes: [],
    notes: "",
    figures,
    solution,
    solutionFigures,
    credit,
  };
});

questions.sort((a, b) => a.id - b.id);
writeFileSync(OUT_JSON, JSON.stringify(questions, null, 1) + "\n");

const by = (k) => Object.entries(Object.groupBy(questions, (q) => q[k])).map(([v, qs]) => `${v}: ${qs.length}`);
console.log(`imported ${questions.length} questions, ${figureCount} figures (${(bytes / 1e6).toFixed(1)} MB)`);
console.log(`  sections  ${by("section").join(" · ")}`);
console.log(`  types     ${by("type").join(" · ")}`);
console.log(`  solutions ${questions.filter((q) => q.solution).length}, credits ${questions.filter((q) => q.credit).length}`);
console.log(`  -> ${OUT_JSON}\n  -> ${FIG_DIR}`);
