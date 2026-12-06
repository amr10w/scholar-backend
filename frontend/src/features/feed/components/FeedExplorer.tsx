"use client";

import { useState } from "react";
import { Building2, ExternalLink, Hash, Repeat2, RotateCcw, UserRound, Users, X } from "lucide-react";
import { Input } from "@/src/components/ui/InputField/Input";
import Select from "@/src/components/ui/Select/Select";
import {
  EMPTY_FEED_FILTERS,
  type FeedFilters,
  type KindFilter,
  type SortOrder,
  TIME_WINDOWS,
  type TimeWindow,
  categoryCounts,
  filterPosts,
  groupByPeriod,
  topTags,
  visibleAuthors as authorsFor,
} from "../feed.logic";
import type { FeedAuthor, FeedPost } from "../feed.type";
import LinkedInEmbed from "./LinkedInEmbed";

const PAGE = 8;
const CARD_TAGS = 5;

const EYEBROW = "flex items-center gap-3 font-secondary text-xs uppercase tracking-eyebrow text-accent-300";

const pill = (active: boolean) =>
  `shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-2.5 py-1 text-left font-main text-xs tracking-normal transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300 ${
    active
      ? "border-accent-300 bg-accent-400/15 text-accent-100"
      : "border-neutral-600 text-neutral-100 hover:border-neutral-400 hover:text-neutral-50"
  }`;

// Fixed locale + UTC so server and client render the same string (no hydration mismatch).
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const formatDate = (unix: number | null) => (unix ? dateFmt.format(unix * 1000) : "");

const initials = (name: string) =>
  name
    .replace(/[^\p{L}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

const Avatar = ({ author, size = "md" }: { author: Pick<FeedAuthor, "name" | "kind">; size?: "sm" | "md" }) => (
  <span
    aria-hidden
    className={`flex shrink-0 items-center justify-center font-main font-semibold tracking-normal ${
      size === "sm" ? "size-7 text-[0.65rem]" : "size-10 text-sm"
    } ${
      author.kind === "company"
        ? "rounded-lg bg-primary-500/30 text-primary-100"
        : "rounded-full bg-accent-600/35 text-accent-100"
    }`}
  >
    {initials(author.name)}
  </span>
);

const KIND_TABS: { id: KindFilter; label: string; icon: typeof Users }[] = [
  { id: "all", label: "Everyone", icon: Users },
  { id: "in", label: "People", icon: UserRound },
  { id: "company", label: "Companies", icon: Building2 },
];

interface FeedExplorerProps {
  posts: FeedPost[];
  authors: FeedAuthor[];
  /** Reference time for "past week" etc.: the feed's export time (see feedNow). */
  now: number;
}

const FeedExplorer = ({ posts, authors, now }: FeedExplorerProps) => {
  const [filters, setFilters] = useState<FeedFilters>(EMPTY_FEED_FILTERS);
  const [limit, setLimit] = useState(PAGE);

  // Every filter change starts the list from the top again.
  const update = (patch: Partial<FeedFilters>) => {
    setFilters({ ...filters, ...patch });
    setLimit(PAGE);
  };
  const pick = (id: string | null) => update({ author: filters.author === id ? null : id });
  const pickTag = (tag: string) => update({ tag: filters.tag === tag ? "" : tag });

  const listed = authorsFor(authors, filters);
  const shown = filterPosts(posts, authors, filters, now);
  const groups = groupByPeriod(shown.slice(0, limit), now);
  const categories = categoryCounts(posts, authors, filters, now);
  const tags = topTags(posts, authors, filters, now);
  const activeAuthor = authors.find((a) => a.id === filters.author);
  const dirty = filters.category || filters.tag || filters.window || filters.sort || filters.author || filters.search || filters.kind !== "all";

  return (
    // minmax(0,…) tracks + min-w-0: the horizontally scrolling author strip must not widen the page on mobile.
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-10">
      <aside className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-28 lg:max-h-[calc(100vh-8rem)] lg:self-start lg:overflow-y-auto lg:pr-1 lg:[scrollbar-color:var(--color-neutral-600)_transparent] lg:[scrollbar-width:thin]">
        <div className="flex flex-col gap-3">
          <p className={EYEBROW}>
            Topics
            <span aria-hidden className="h-px flex-1 bg-neutral-700" />
          </p>
          <ul className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:-mx-8 md:px-8 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 lg:pb-0" aria-label="Topics">
            <li className="shrink-0">
              <button type="button" aria-pressed={!filters.category} onClick={() => update({ category: "", tag: "" })} className={pill(!filters.category)}>
                All topics
              </button>
            </li>
            {categories.map(({ id, label, count }) => (
              <li key={id} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={filters.category === id}
                  onClick={() => update({ category: filters.category === id ? "" : id, tag: "" })}
                  className={pill(filters.category === id)}
                >
                  {label}
                  <span className="ml-1.5 font-mono text-[0.65rem] text-neutral-300">{count}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-3">
          <p className={EYEBROW}>
            Sources
            <span aria-hidden className="h-px flex-1 bg-neutral-700" />
          </p>
          <div className="flex gap-1 rounded-full border border-neutral-600 bg-neutral-800/40 p-1" role="tablist" aria-label="Source type">
            {KIND_TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={filters.kind === id}
                onClick={() => update({ kind: id, author: null })}
                className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 py-1.5 font-main text-xs tracking-normal transition-colors ${
                  filters.kind === id ? "bg-accent-400/20 text-accent-100" : "text-neutral-100 hover:text-neutral-50"
                }`}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            ))}
          </div>

          <Input
            id="feed-author-search"
            type="search"
            size="sm"
            placeholder="Find an author"
            aria-label="Find an author"
            value={filters.search}
            onChange={(e) => update({ search: e.target.value, author: null })}
          />

          <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible" aria-label="Authors">
            {listed.map((a) => {
              const active = filters.author === a.id;
              return (
                <li key={a.id} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => pick(a.id)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? "border-accent-300 bg-accent-400/15"
                        : "border-neutral-700 bg-neutral-800/30 hover:border-neutral-500 lg:border-transparent lg:bg-transparent lg:hover:bg-neutral-800/50"
                    }`}
                  >
                    <Avatar author={a} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate font-main text-sm tracking-normal ${active ? "text-neutral-50" : "text-neutral-100"}`}>
                        {a.name}
                      </span>
                    </span>
                    <span className="font-main text-xs text-neutral-200 tabular-nums">{a.count}</span>
                  </button>
                </li>
              );
            })}
            {listed.length === 0 && <li className="px-2 font-secondary text-sm text-neutral-200">No authors match.</li>}
          </ul>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-neutral-200" aria-live="polite">
            <span className="font-semibold text-neutral-50 tabular-nums">{shown.length}</span> {shown.length === 1 ? "post" : "posts"}
            {activeAuthor ? (
              <>
                {" "}by <span className="font-semibold text-neutral-50">{activeAuthor.name}</span>
              </>
            ) : (
              <>
                {" "}from <span className="tabular-nums">{listed.length}</span> sources
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <Select
                id="feed-window"
                label="Posted"
                value={filters.window}
                onChange={(v) => update({ window: v as TimeWindow })}
                options={TIME_WINDOWS.map((w) => ({ value: w.id, label: w.label }))}
              />
            </div>
            <div className="w-36">
              <Select
                id="feed-sort"
                label="Sort"
                value={filters.sort}
                onChange={(v) => update({ sort: v as SortOrder })}
                options={[
                  { value: "", label: "Newest first" },
                  { value: "oldest", label: "Oldest first" },
                ]}
              />
            </div>
          </div>
        </div>

        {(tags.length > 0 || activeAuthor || dirty) && (
          <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:-mx-8 md:px-8 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 lg:pb-0">
            {tags.map(({ tag, count }) => (
              <button key={tag} type="button" aria-pressed={filters.tag === tag} onClick={() => pickTag(tag)} className={pill(filters.tag === tag)}>
                <Hash aria-hidden className="mr-0.5 inline size-3 align-[-2px] text-neutral-300" />
                {tag}
                <span className="ml-1.5 font-mono text-[0.65rem] text-neutral-300">{count}</span>
              </button>
            ))}
            {filters.tag && !tags.some((t) => t.tag === filters.tag) && (
              <button type="button" onClick={() => pickTag(filters.tag)} className={`${pill(true)} flex items-center gap-1`}>
                #{filters.tag} <X aria-hidden className="size-3" />
              </button>
            )}
            <span className="ml-auto flex shrink-0 items-center gap-4 whitespace-nowrap">
              {activeAuthor && (
                <a
                  href={activeAuthor.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 font-main text-sm text-accent-300 hover:text-accent-200"
                >
                  Follow on LinkedIn <ExternalLink className="size-3.5" />
                </a>
              )}
              {dirty ? (
                <button
                  type="button"
                  onClick={() => update(EMPTY_FEED_FILTERS)}
                  className="flex cursor-pointer items-center gap-1.5 font-main text-sm text-neutral-200 hover:text-neutral-50"
                >
                  <RotateCcw aria-hidden className="size-3.5" /> Clear filters
                </button>
              ) : null}
            </span>
          </div>
        )}

        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`feed-period-${g.id}`} className="flex flex-col gap-4">
            <h2 id={`feed-period-${g.id}`} className={EYEBROW}>
              {g.label}
              <span aria-hidden className="h-px flex-1 bg-neutral-700" />
            </h2>
            <ol className="grid gap-6 xl:grid-cols-2">
              {g.posts.map((p) => (
                <PostCard key={p.post_urn} post={p} activeTag={filters.tag} onAuthor={pick} onTag={pickTag} />
              ))}
            </ol>
          </section>
        ))}

        {shown.length === 0 && (
          <p className="rounded-2xl border border-neutral-600 px-6 py-16 text-center font-secondary text-neutral-200">
            {posts.length ? "No posts match these filters." : "No posts yet. Check back after the next refresh."}
          </p>
        )}

        {shown.length > limit && (
          <button
            type="button"
            onClick={() => setLimit(limit + PAGE)}
            className="mx-auto cursor-pointer rounded-full border border-neutral-500 px-5 py-2 font-main text-sm text-neutral-100 transition-colors hover:border-accent-300 hover:text-accent-200"
          >
            Load {Math.min(PAGE, shown.length - limit)} more posts
          </button>
        )}
      </div>
    </div>
  );
};

interface PostCardProps {
  post: FeedPost;
  activeTag: string;
  onAuthor: (id: string) => void;
  onTag: (tag: string) => void;
}

const PostCard = ({ post: p, activeTag, onAuthor, onTag }: PostCardProps) => (
  <li className="flex min-w-0 flex-col gap-3 rounded-2xl border border-neutral-600 bg-neutral-800/35 p-3 transition-colors hover:border-neutral-500 sm:p-4">
    <header className="flex items-center gap-3">
      <Avatar author={{ name: p.author_name, kind: p.author_kind }} />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onAuthor(p.author_id)}
          className="block max-w-full cursor-pointer truncate text-left font-main text-base tracking-normal text-neutral-50 hover:text-accent-200"
        >
          {p.author_name}
        </button>
        <p className="flex items-center gap-1.5 font-secondary text-xs text-neutral-200">
          {p.author_kind === "company" ? "Company" : "Member"}
          {p.posted_at ? <> · <time dateTime={new Date(p.posted_at * 1000).toISOString()}>{formatDate(p.posted_at)}</time></> : null}
          {p.is_repost && (
            <span className="flex items-center gap-1">
              · <Repeat2 className="size-3" /> Repost
            </span>
          )}
        </p>
      </div>
      <a
        href={p.post_url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${p.author_name}'s post on LinkedIn`}
        className="rounded-lg p-2 text-neutral-200 transition-colors hover:bg-neutral-700/60 hover:text-neutral-50"
      >
        <ExternalLink className="size-4" />
      </a>
    </header>
    {p.tags.length > 0 && (
      <ul className="flex flex-wrap gap-1.5" aria-label="Hashtags">
        {p.tags.slice(0, CARD_TAGS).map((t) => (
          <li key={t}>
            <button
              type="button"
              aria-pressed={activeTag === t}
              onClick={() => onTag(t)}
              className={`cursor-pointer rounded-md px-2 py-0.5 font-secondary text-xs transition-colors ${
                activeTag === t ? "bg-accent-400/25 text-accent-100 ring-1 ring-accent-300/60" : "bg-neutral-700/60 text-neutral-100 hover:text-neutral-50"
              }`}
            >
              #{t}
            </button>
          </li>
        ))}
        {p.tags.length > CARD_TAGS && <li className="px-1 font-secondary text-xs text-neutral-300">+{p.tags.length - CARD_TAGS}</li>}
      </ul>
    )}
    <LinkedInEmbed post={p} />
  </li>
);

export default FeedExplorer;
