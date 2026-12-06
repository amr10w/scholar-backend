#!/usr/bin/env node
// Copies the LinkedIn fetcher's export into the site's bundled feed data.
//   npm run feed:sync                      # default: ../../linkedin/public/posts.json
//   npm run feed:sync -- /path/posts.json  # or LINKEDIN_POSTS_FILE=/path/posts.json
// Only post ids/links are copied (that's all posts.json contains), never post content.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(process.argv[2] ?? process.env.LINKEDIN_POSTS_FILE ?? resolve(here, "../../../linkedin/public/posts.json"));
const dest = resolve(here, "../src/features/feed/data/posts.json");
const PREFIX = "https://www.linkedin.com/embed/feed/update/urn:li:";

const data = JSON.parse(readFileSync(src, "utf8"));
if (!Array.isArray(data.posts)) throw new Error(`${src}: no "posts" array`);
const bad = data.posts.filter((p) => typeof p?.embed_url !== "string" || !p.embed_url.startsWith(PREFIX));
if (bad.length) throw new Error(`${src}: ${bad.length} posts have a non-LinkedIn embed_url; refusing to sync`);

writeFileSync(dest, JSON.stringify(data, null, 1) + "\n");
const when = data.generated_at ? new Date(data.generated_at * 1000).toISOString() : "unknown";
console.log(`synced ${data.posts.length} posts (generated ${when})\n  ${src}\n  -> ${dest}`);
