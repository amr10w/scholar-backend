/** The only iframe source we ever render. Anything else in posts.json is dropped. */
export const EMBED_PREFIX = "https://www.linkedin.com/embed/feed/update/urn:li:";
export const LINKEDIN_PREFIX = "https://www.linkedin.com/";

/** How often the server re-reads a remote posts.json (seconds). */
export const FEED_REVALIDATE = 3600;
