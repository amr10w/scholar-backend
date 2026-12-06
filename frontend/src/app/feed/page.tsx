import type { Metadata } from "next";
import { ToolsContainer, ToolsHero } from "@/src/features/tools";
import { FeedExplorer, feedNow, getAuthors, loadFeed } from "@/src/features/feed";

export const metadata: Metadata = {
  title: "NEXUS | Feed",
  description:
    "Recent public LinkedIn posts from engineers, researchers and companies in semiconductors and AI, hand-picked by the NEXUS team.",
};

// Re-read posts.json at most once an hour (must be a literal; matches FEED_REVALIDATE).
export const revalidate = 3600;

const updatedFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export default async function FeedPage() {
  const { posts, generated_at } = await loadFeed();
  const authors = getAuthors(posts);
  const people = authors.filter((a) => a.kind === "in").length;

  return (
    <main className="w-full flex-1 pb-25 font-main">
      <ToolsHero
        eyebrow="NEXUS Feed"
        title={
          <>
            Learn from the people
            <br />
            <em>building the field</em>.
          </>
        }
        body={`Recent public posts from engineers, researchers and companies we follow, shown through LinkedIn's official embeds. We store post links only, never content.${
          generated_at ? ` Last refreshed ${updatedFmt.format(generated_at * 1000)}.` : ""
        }`}
        stats={[
          { value: String(posts.length), label: "Posts" },
          { value: String(people), label: "People" },
          { value: String(authors.length - people), label: "Companies" },
          { value: "0", label: "Ads or tracking" },
        ]}
      />

      <ToolsContainer className="mt-14">
        <FeedExplorer posts={posts} authors={authors} now={feedNow(generated_at, posts)} />
      </ToolsContainer>
    </main>
  );
}
