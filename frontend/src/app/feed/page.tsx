import type { Metadata } from "next";
import { Rss } from "lucide-react";
import CatalogPage from "@/src/components/catalog/CatalogPage";
import { HubInfoCard } from "@/src/components/hub";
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
    <CatalogPage
      title="NEXUS Feed"
      description="Recent public LinkedIn posts from engineers, researchers and companies in semiconductors and AI, hand-picked by the NEXUS team."
    >
      <div className="flex w-full min-w-0 flex-col gap-6">
        <HubInfoCard
          title="Learn from the people building the field"
          icon={<Rss className="size-8" />}
          description={`Recent public posts from engineers, researchers and companies we follow, shown through LinkedIn's official embeds. We store post links only, never content.${
            generated_at ? ` Last refreshed ${updatedFmt.format(generated_at * 1000)}.` : ""
          }`}
          stats={[
            { value: String(posts.length), label: "Posts" },
            { value: String(people), label: "People" },
            { value: String(authors.length - people), label: "Companies" },
            { value: "0", label: "Ads or tracking" },
          ]}
        />
        <FeedExplorer posts={posts} authors={authors} now={feedNow(generated_at, posts)} />
      </div>
    </CatalogPage>
  );
}
