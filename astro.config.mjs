import { defineConfig } from "astro/config";

// Set SITE_URL (for example https://example.com) as a build variable once the domain is decided.
// It enables canonical URLs, the sitemap and the Sitemap line in robots.txt.
const raw = (process.env.SITE_URL ?? "").trim();
if (raw && !/^https?:\/\/[^/\s]+/i.test(raw)) {
  throw new Error(`SITE_URL must start with http:// or https:// (got "${raw}")`);
}

export default defineConfig({
  output: "static",
  site: raw || undefined
});
