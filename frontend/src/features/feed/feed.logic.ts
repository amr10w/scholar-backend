// Client-safe filtering for the feed page. No JSON imports here: posts arrive as props.
import { FEED_CATEGORIES, OTHER_CATEGORY, categoriesOf } from "./feed.categories";
import type { FeedAuthor, FeedPost } from "./feed.type";

const DAY = 86_400;

export type KindFilter = "all" | "in" | "company";
export type TimeWindow = "" | "week" | "month" | "quarter" | "year";
export type SortOrder = "" | "oldest"; // "" = newest first

export const TIME_WINDOWS: { id: TimeWindow; label: string; days: number | null }[] = [
  { id: "", label: "Any time", days: null },
  { id: "week", label: "Past week", days: 7 },
  { id: "month", label: "Past month", days: 30 },
  { id: "quarter", label: "Past 3 months", days: 90 },
  { id: "year", label: "Past year", days: 365 },
];

export interface FeedFilters {
  kind: KindFilter;
  search: string; // author name
  author: string | null;
  category: string; // "" = all
  tag: string; // "" = any
  window: TimeWindow;
  sort: SortOrder;
}

export const EMPTY_FEED_FILTERS: FeedFilters = {
  kind: "all",
  search: "",
  author: null,
  category: "",
  tag: "",
  window: "",
  sort: "",
};

/**
 * The reference "now" for relative time. It is the feed's export time, not the visitor's clock,
 * so the server and client render identical groups (no hydration mismatch) and a stale feed
 * still shows its own last week rather than an empty one.
 */
export const feedNow = (generatedAt: number | null, posts: FeedPost[]) =>
  generatedAt ?? posts.reduce((m, p) => Math.max(m, p.posted_at ?? 0), 0);

/** Authors in the sidebar list: by kind and name search. */
export const visibleAuthors = (authors: FeedAuthor[], f: Pick<FeedFilters, "kind" | "search">) => {
  const term = f.search.trim().toLowerCase();
  return authors.filter((a) => (f.kind === "all" || a.kind === f.kind) && (!term || a.name.toLowerCase().includes(term)));
};

const inWindow = (p: FeedPost, window: TimeWindow, now: number) => {
  const days = TIME_WINDOWS.find((w) => w.id === window)?.days;
  return days == null || (p.posted_at != null && p.posted_at >= now - days * DAY);
};

type Facet = "category" | "tag";

/** Every filter except the ones in `skip`; used for the counts next to each facet option. */
function applyFilters(posts: FeedPost[], authors: FeedAuthor[], f: FeedFilters, now: number, skip: Facet[] = []) {
  const ids = new Set(visibleAuthors(authors, f).map((a) => a.id));
  return posts.filter(
    (p) =>
      (f.author ? p.author_id === f.author : ids.has(p.author_id)) &&
      inWindow(p, f.window, now) &&
      (skip.includes("category") || !f.category || categoriesOf(p.tags).includes(f.category)) &&
      (skip.includes("tag") || !f.tag || p.tags.includes(f.tag)),
  );
}

export function filterPosts(posts: FeedPost[], authors: FeedAuthor[], f: FeedFilters, now: number) {
  const shown = applyFilters(posts, authors, f, now);
  const key = (p: FeedPost) => p.posted_at ?? 0;
  return shown.toSorted((a, b) => (f.sort === "oldest" ? key(a) - key(b) : key(b) - key(a)));
}

export interface CategoryCount {
  id: string;
  label: string;
  count: number;
}

/** Post count per category under the other active filters; empty categories are dropped. */
export function categoryCounts(posts: FeedPost[], authors: FeedAuthor[], f: FeedFilters, now: number): CategoryCount[] {
  const counts = new Map<string, number>();
  for (const p of applyFilters(posts, authors, f, now, ["category"]))
    for (const id of categoriesOf(p.tags)) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...FEED_CATEGORIES, OTHER_CATEGORY]
    .map(({ id, label }) => ({ id, label, count: counts.get(id) ?? 0 }))
    .filter((c) => c.count > 0 || c.id === f.category);
}

/** Most used hashtags among the posts matching everything but the tag filter. */
export function topTags(posts: FeedPost[], authors: FeedAuthor[], f: FeedFilters, now: number, limit = 12) {
  const counts = new Map<string, number>();
  for (const p of applyFilters(posts, authors, f, now, ["tag"])) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts]
    .toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([tag, count]) => ({ tag, count }));
}

export interface PostGroup {
  id: string;
  label: string;
  posts: FeedPost[];
}

const PERIODS: { id: string; label: string; days: number }[] = [
  { id: "week", label: "This week", days: 7 },
  { id: "month", label: "This month", days: 30 },
  { id: "quarter", label: "Last 3 months", days: 90 },
  { id: "year", label: "This year", days: 365 },
  { id: "older", label: "Older", days: Infinity },
];

/** Splits already sorted posts into consecutive age buckets, keeping their order. */
export function groupByPeriod(posts: FeedPost[], now: number): PostGroup[] {
  const groups: PostGroup[] = [];
  for (const p of posts) {
    const period = p.posted_at == null ? { id: "undated", label: "Undated" } : PERIODS.find((x) => p.posted_at! >= now - x.days * DAY)!;
    const last = groups.at(-1);
    if (last?.id === period.id) last.posts.push(p);
    else groups.push({ id: period.id, label: period.label, posts: [p] });
  }
  return groups;
}
