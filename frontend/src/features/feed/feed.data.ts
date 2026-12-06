import bundled from "./data/posts.json";
import type { FeedAuthor, FeedData, FeedPost } from "./feed.type";

import { EMBED_PREFIX, FEED_REVALIDATE, LINKEDIN_PREFIX } from "./feed.constants";

export { EMBED_PREFIX };

const isSafePost = (p: unknown): p is FeedPost => {
  if (!p || typeof p !== "object") return false;
  const x = p as Record<string, unknown>;
  return (
    typeof x.embed_url === "string" &&
    x.embed_url.startsWith(EMBED_PREFIX) &&
    typeof x.post_url === "string" &&
    x.post_url.startsWith(LINKEDIN_PREFIX) &&
    typeof x.author_url === "string" &&
    x.author_url.startsWith(LINKEDIN_PREFIX) &&
    typeof x.author_id === "string" &&
    typeof x.author_name === "string" &&
    typeof x.post_urn === "string"
  );
};

const TAG = /^[\p{L}\p{N}_-]{1,60}$/u;

/** Hashtags are display text and filter keys: keep short word-like strings, lowercased, unique. */
const sanitizeTags = (tags: unknown): string[] =>
  Array.isArray(tags)
    ? [...new Set(tags.filter((t): t is string => typeof t === "string" && TAG.test(t)).map((t) => t.toLowerCase()))]
    : [];

export function sanitizeFeed(input: unknown): FeedData {
  const raw = (input ?? {}) as { generated_at?: unknown; posts?: unknown };
  const posts = (Array.isArray(raw.posts) ? raw.posts : [])
    .filter(isSafePost)
    .map((p) => ({ ...p, author_kind: p.author_kind === "company" ? "company" : "in", tags: sanitizeTags(p.tags) }) as FeedPost)
    .toSorted((a, b) => (b.posted_at ?? 0) - (a.posted_at ?? 0));

  return {
    generated_at: typeof raw.generated_at === "number" ? raw.generated_at : null,
    posts,
  };
}

/**
 * Source of truth, in order:
 *  1. `LINKEDIN_POSTS_URL` — a posts.json published by the fetcher (cached, revalidated hourly).
 *  2. The copy bundled at `features/feed/data/posts.json` (updated by `npm run feed:sync`).
 */
export async function loadFeed(): Promise<FeedData> {
  const url = process.env.LINKEDIN_POSTS_URL;
  if (url) {
    try {
      const res = await fetch(url, { next: { revalidate: FEED_REVALIDATE } });
      if (res.ok) return sanitizeFeed(await res.json());
      console.error(`[feed] ${url} -> HTTP ${res.status}, using bundled posts.json`);
    } catch (e) {
      console.error(`[feed] ${url} unreachable, using bundled posts.json`, e);
    }
  }
  return sanitizeFeed(bundled);
}

export function getAuthors(posts: FeedPost[]): FeedAuthor[] {
  const map = new Map<string, FeedAuthor>();
  for (const p of posts) {
    const a = map.get(p.author_id);
    if (a) {
      a.count++;
      a.latest = Math.max(a.latest, p.posted_at ?? 0);
    } else {
      map.set(p.author_id, {
        id: p.author_id,
        name: p.author_name || p.author_id,
        kind: p.author_kind,
        url: p.author_url,
        count: 1,
        latest: p.posted_at ?? 0,
      });
    }
  }
  return [...map.values()].toSorted((a, b) => b.latest - a.latest);
}
