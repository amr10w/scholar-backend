"use client";

import { useState } from "react";
import { EMBED_PREFIX } from "../feed.constants";
import type { FeedPost } from "../feed.type";

/** LinkedIn's official embed iframe, lazy-loaded, with a skeleton until it paints. */
const LinkedInEmbed = ({ post }: { post: FeedPost }) => {
  const [loaded, setLoaded] = useState(false);

  // Defence in depth: the server already filtered these, never trust it blindly.
  if (!post.embed_url.startsWith(EMBED_PREFIX)) return null;

  return (
    <div className="relative h-150 w-full overflow-hidden rounded-xl bg-white">
      {!loaded && (
        <div aria-hidden className="absolute inset-0 flex flex-col gap-3 bg-neutral-800 p-5">
          <div className="flex items-center gap-3">
            <div className="size-12 animate-pulse rounded-full bg-neutral-700" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-3 w-1/2 animate-pulse rounded bg-neutral-700" />
              <div className="h-2.5 w-1/3 animate-pulse rounded bg-neutral-700" />
            </div>
          </div>
          {[92, 100, 86, 70].map((w) => (
            <div key={w} className="h-3 animate-pulse rounded bg-neutral-700" style={{ width: `${w}%` }} />
          ))}
          <div className="mt-2 flex-1 animate-pulse rounded-lg bg-neutral-700/70" />
        </div>
      )}
      <iframe
        src={post.embed_url}
        title={`LinkedIn post by ${post.author_name}`}
        loading="lazy"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={() => setLoaded(true)}
        className={`block h-full w-full border-0 transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  );
};

export default LinkedInEmbed;
