/** One entry of `posts.json`, the contract written by `linkedin/fetch_posts.py`. */
export interface FeedPost {
  author_id: string;
  author_kind: "in" | "company";
  author_name: string;
  author_url: string;
  post_urn: string;
  embed_url: string;
  post_url: string;
  posted_at: number | null; // unix seconds
  is_repost: boolean;
  /** Lowercased hashtags without "#", read from the public embed page. `[]` when none. */
  tags: string[];
}

export interface FeedData {
  generated_at: number | null;
  posts: FeedPost[];
}

export interface FeedAuthor {
  id: string;
  name: string;
  kind: FeedPost["author_kind"];
  url: string;
  count: number;
  latest: number;
}
