import { describe, expect, it } from "vitest";
import bundled from "./data/posts.json";
import { EMBED_PREFIX, getAuthors, sanitizeFeed } from "./feed.data";

const post = (over: Record<string, unknown> = {}) => ({
  author_id: "andrewyng",
  author_kind: "in",
  author_name: "Andrew Ng",
  author_url: "https://www.linkedin.com/in/andrewyng/",
  post_urn: "urn:li:activity:1",
  embed_url: `${EMBED_PREFIX}activity:1`,
  post_url: "https://www.linkedin.com/feed/update/urn:li:activity:1/",
  posted_at: 100,
  is_repost: false,
  ...over,
});

describe("sanitizeFeed", () => {
  it("drops posts whose iframe or links point anywhere but LinkedIn", () => {
    const { posts } = sanitizeFeed({
      posts: [
        post(),
        post({ embed_url: "https://evil.example/embed" }),
        post({ embed_url: "javascript:alert(1)" }),
        post({ post_url: "https://evil.example/" }),
        post({ author_url: "http://www.linkedin.com/in/x" }),
        null,
        "junk",
      ],
    });
    expect(posts).toHaveLength(1);
  });

  it("sorts newest first and tolerates missing fields", () => {
    const out = sanitizeFeed({
      generated_at: "nope",
      posts: [post({ post_urn: "a", posted_at: 1 }), post({ post_urn: "b", posted_at: 9 }), post({ post_urn: "c", posted_at: null })],
    });
    expect(out.posts.map((p) => p.post_urn)).toEqual(["b", "a", "c"]);
    expect(out.generated_at).toBeNull();
    expect(sanitizeFeed(undefined)).toEqual({ generated_at: null, posts: [] });
  });

  it("accepts every post in the bundled posts.json", () => {
    const raw = bundled as { posts: unknown[] };
    expect(sanitizeFeed(bundled).posts).toHaveLength(raw.posts.length);
  });
});

describe("sanitizeFeed tags", () => {
  it("keeps word-like hashtags, lowercased and unique; defaults to []", () => {
    const { posts } = sanitizeFeed({
      posts: [
        post({ tags: ["ASIC", "asic", "vlsi", "<script>", "", 7, "a".repeat(61), "système"] }),
        post({ post_urn: "urn:li:activity:2" }),
        post({ post_urn: "urn:li:activity:3", tags: "asic" }),
      ],
    });
    expect(posts.map((p) => p.tags)).toEqual([["asic", "vlsi", "système"], [], []]);
  });
});

describe("getAuthors", () => {
  it("groups posts per author with counts, most recently active first", () => {
    const authors = getAuthors(
      sanitizeFeed({
        posts: [
          post({ post_urn: "1", posted_at: 5 }),
          post({ post_urn: "2", posted_at: 50 }),
          post({ post_urn: "3", author_id: "dair-ai", author_kind: "company", author_name: "DAIR.AI", posted_at: 20 }),
        ],
      }).posts,
    );
    expect(authors.map((a) => [a.id, a.count, a.latest, a.kind])).toEqual([
      ["andrewyng", 2, 50, "in"],
      ["dair-ai", 1, 20, "company"],
    ]);
  });
});
