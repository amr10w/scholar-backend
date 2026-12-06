import { describe, expect, it } from "vitest";
import digitalElectronics from "./data/digital-electronics.json";
import networks from "./data/networks.json";
import {
  EMPTY_COURSE_FILTERS,
  filterCourses,
  roadmapStats,
  shortTerm,
  shortUniversity,
  topicCoverage,
  universityMatrix,
} from "./roadmaps.logic";
import type { Course, Roadmap, Tier } from "./roadmaps.type";

const course = (over: Partial<Course>): Course => ({
  university: "Cairo University",
  term: "First Year - First Term",
  title: "Logic Circuits",
  instructors: ["Dr. A"],
  topics: [],
  outline: [],
  resources: [],
  ...over,
});

describe("shortTerm", () => {
  it("abbreviates year and term", () => {
    expect(shortTerm("Second Year - First Term")).toBe("Y2 · T1");
  });
  it("keeps alternatives", () => {
    expect(shortTerm("Second Year - Second Term or Fourth Year - Second Term")).toBe("Y2 · T2 / Y4 · T2");
  });
  it("handles null and unknown", () => {
    expect(shortTerm(null)).toBe("");
    expect(shortTerm("Summer")).toBe("Summer");
  });
});

describe("shortUniversity", () => {
  it("drops the word University", () => {
    expect(shortUniversity("Ain Shams University")).toBe("Ain Shams");
  });
});

describe("filterCourses", () => {
  const courses = [
    course({ topics: ["FPGA", "Boolean Algebra"] }),
    course({ university: "Minya University", title: "Digital Verification", topics: ["SystemVerilog"], instructors: ["Dr. Bassem"] }),
  ];

  it("returns everything with no filters", () => {
    expect(filterCourses(courses, EMPTY_COURSE_FILTERS)).toHaveLength(2);
  });
  it("requires every selected topic", () => {
    expect(filterCourses(courses, { ...EMPTY_COURSE_FILTERS, topics: ["FPGA", "Boolean Algebra"] })).toHaveLength(1);
    expect(filterCourses(courses, { ...EMPTY_COURSE_FILTERS, topics: ["FPGA", "SystemVerilog"] })).toHaveLength(0);
  });
  it("filters by university and searches instructors", () => {
    expect(filterCourses(courses, { ...EMPTY_COURSE_FILTERS, university: "Minya University" })[0].title).toBe("Digital Verification");
    expect(filterCourses(courses, { ...EMPTY_COURSE_FILTERS, search: "bassem" })).toHaveLength(1);
  });
});

describe("topicCoverage", () => {
  it("counts courses per topic, including topics missing from the legend", () => {
    const tier: Tier = {
      number: 1,
      slug: "t",
      title: "T",
      topics: ["A", "B"],
      courses: [course({ topics: ["A"] }), course({ topics: ["A", "C"] })],
    };
    expect(topicCoverage(tier)).toEqual([
      { topic: "A", count: 2 },
      { topic: "B", count: 0 },
      { topic: "C", count: 1 },
    ]);
  });
});

describe("generated roadmap data", () => {
  const all = [digitalElectronics, networks] as Roadmap[];

  it.each(all.map((r) => [r.slug, r] as const))("%s has tiers with unique slugs and courses", (_, r) => {
    expect(r.tiers.length).toBeGreaterThan(0);
    expect(new Set(r.tiers.map((t) => t.slug)).size).toBe(r.tiers.length);
    for (const t of r.tiers) expect(t.courses.length).toBeGreaterThan(0);
  });

  it("only links to http(s) resources", () => {
    for (const r of all)
      for (const t of r.tiers)
        for (const c of t.courses) for (const res of c.resources) expect(res.url).toMatch(/^https:\/\//);
  });

  it("builds a university x tier matrix that accounts for every course", () => {
    const r = digitalElectronics as Roadmap;
    const cells = universityMatrix(r).flatMap((row) => row.cells.flat());
    expect(cells).toHaveLength(roadmapStats(r).courses);
  });
});
