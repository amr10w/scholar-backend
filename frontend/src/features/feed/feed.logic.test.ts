import { describe, expect, it } from "vitest";
import { categoriesOf } from "./feed.categories";
import { getAuthors } from "./feed.data";
import {
  EMPTY_FEED_FILTERS,
  type FeedFilters,
  categoryCounts,
  feedNow,
  filterPosts,
  groupByPeriod,
  topTags,
} from "./feed.logic";
import type { FeedPost } from "./feed.type";

const DAY = 86_400;
const NOW = 1_800_000_000;

const post = (id: string, ageDays: number | null, tags: string[] = [], over: Partial<FeedPost> = {}): FeedPost => ({
  author_id: "a",
  author_kind: "in",
  author_name: "Ada",
  author_url: "https://www.linkedin.com/in/a/",
  post_urn: `urn:li:activity:${id}`,
  embed_url: `https://www.linkedin.com/embed/feed/update/urn:li:activity:${id}`,
  post_url: `https://www.linkedin.com/feed/update/urn:li:activity:${id}/`,
  posted_at: ageDays == null ? null : NOW - ageDays * DAY,
  is_repost: false,
  tags,
  ...over,
});

const POSTS = [
  post("1", 1, ["asic", "vlsi"]),
  post("2", 10, ["uvm", "systemverilog"]),
  post("3", 40, ["hiring"], { author_id: "co", author_kind: "company", author_name: "Chips Inc" }),
  post("4", 200, []),
  post("5", null, ["llvm"]),
];
const AUTHORS = getAuthors(POSTS);
const f = (over: Partial<FeedFilters> = {}) => ({ ...EMPTY_FEED_FILTERS, ...over });
const ids = (ps: FeedPost[]) => ps.map((p) => p.post_urn.split(":").at(-1));

describe("categoriesOf", () => {
  it("maps hashtags to every matching category, in a stable order", () => {
    expect(categoriesOf(["vlsi", "uvm"])).toEqual(["asic", "verification"]);
    expect(categoriesOf(["systemverilog"])).toEqual(["digital"]);
  });
  it("puts untagged and unknown-tag posts in Other", () => {
    expect(categoriesOf([])).toEqual(["other"]);
    expect(categoriesOf(["randomstuff"])).toEqual(["other"]);
  });
});

describe("filterPosts", () => {
  it("sorts newest first by default and oldest first on request, undated last/first", () => {
    expect(ids(filterPosts(POSTS, AUTHORS, f(), NOW))).toEqual(["1", "2", "3", "4", "5"]);
    expect(ids(filterPosts(POSTS, AUTHORS, f({ sort: "oldest" }), NOW))).toEqual(["5", "4", "3", "2", "1"]);
  });
  it("keeps only posts inside the time window, dropping undated ones", () => {
    expect(ids(filterPosts(POSTS, AUTHORS, f({ window: "week" }), NOW))).toEqual(["1"]);
    expect(ids(filterPosts(POSTS, AUTHORS, f({ window: "month" }), NOW))).toEqual(["1", "2"]);
    expect(ids(filterPosts(POSTS, AUTHORS, f({ window: "year" }), NOW))).toEqual(["1", "2", "3", "4"]);
  });
  it("combines category, tag, kind and author filters", () => {
    expect(ids(filterPosts(POSTS, AUTHORS, f({ category: "verification" }), NOW))).toEqual(["2"]);
    expect(ids(filterPosts(POSTS, AUTHORS, f({ category: "other" }), NOW))).toEqual(["4"]);
    expect(ids(filterPosts(POSTS, AUTHORS, f({ tag: "vlsi" }), NOW))).toEqual(["1"]);
    expect(ids(filterPosts(POSTS, AUTHORS, f({ kind: "company" }), NOW))).toEqual(["3"]);
    expect(ids(filterPosts(POSTS, AUTHORS, f({ author: "a", category: "careers" }), NOW))).toEqual([]);
  });
});

describe("facet counts", () => {
  it("counts categories under the other filters, ignoring the selected category", () => {
    const all = categoryCounts(POSTS, AUTHORS, f({ category: "asic" }), NOW);
    expect(all.find((c) => c.id === "asic")?.count).toBe(1);
    expect(all.find((c) => c.id === "careers")?.count).toBe(1);
    const recent = categoryCounts(POSTS, AUTHORS, f({ window: "week" }), NOW);
    expect(recent.map((c) => c.id)).toEqual(["asic"]);
  });
  it("ranks tags by use within the current category", () => {
    expect(topTags(POSTS, AUTHORS, f({ category: "verification", tag: "uvm" }), NOW)).toEqual([
      { tag: "systemverilog", count: 1 },
      { tag: "uvm", count: 1 },
    ]);
  });
});

describe("time", () => {
  it("uses the export time as now, else the newest post", () => {
    expect(feedNow(123, POSTS)).toBe(123);
    expect(feedNow(null, POSTS)).toBe(NOW - DAY);
  });
  it("groups sorted posts into consecutive age buckets", () => {
    const groups = groupByPeriod(filterPosts(POSTS, AUTHORS, f(), NOW), NOW);
    expect(groups.map((g) => [g.label, ids(g.posts)])).toEqual([
      ["This week", ["1"]],
      ["This month", ["2"]],
      ["Last 3 months", ["3"]],
      ["This year", ["4"]],
      ["Undated", ["5"]],
    ]);
  });
});
