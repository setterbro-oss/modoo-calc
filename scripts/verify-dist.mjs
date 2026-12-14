// Checks the built site in dist/ before it can be deployed. Exits with code 1 on any problem.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { calculators, calculatorPath } from "../src/data/calculators.js";
import { STATIC_PAGES } from "../src/data/site.js";

const dist = process.argv[2] ?? "dist";
const siteUrl = (process.env.SITE_URL ?? "").trim();
const errors = [];
const fail = (message) => errors.push(message);

const routes = ["/", ...calculators.map((c) => calculatorPath(c.slug)), ...STATIC_PAGES.map((p) => p.path)];
const read = (file) => readFileSync(file, "utf8");
const pageFile = (route) => join(dist, route, "index.html");

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

function resolveLocal(path) {
  const clean = path.split("#")[0].split("?")[0];
  if (clean === "") return true;
  const target = join(dist, decodeURIComponent(clean));
  if (clean.endsWith("/")) return existsSync(join(target, "index.html"));
  if (extname(clean)) return existsSync(target);
  return existsSync(join(target, "index.html")) || existsSync(`${target}.html`);
}

if (!existsSync(dist)) {
  console.error(`verify-dist: "${dist}" does not exist. Run the build first.`);
  process.exit(1);
}

const titles = new Map();
const descriptions = new Map();

for (const route of routes) {
  const file = pageFile(route);
  if (!existsSync(file)) {
    fail(`${route}: page was not generated (${file})`);
    continue;
  }
  const html = read(file);
  if (html.length < 1500) fail(`${route}: page is suspiciously small (${html.length} bytes)`);
  if (!/<html[^>]*lang="ko"/.test(html)) fail(`${route}: missing lang="ko"`);
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1]?.trim();
  if (!title) fail(`${route}: missing <title>`);
  else if (titles.has(title)) fail(`${route}: duplicate <title> also used by ${titles.get(title)}`);
  else titles.set(title, route);
  const description = /<meta name="description" content="([^"]*)"/.exec(html)?.[1]?.trim();
  if (!description) fail(`${route}: missing meta description`);
  else if (descriptions.has(description)) fail(`${route}: duplicate meta description also used by ${descriptions.get(description)}`);
  else descriptions.set(description, route);
  if ((html.match(/<h1[\s>]/g) ?? []).length !== 1) fail(`${route}: expected exactly one <h1>`);
  for (const block of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(block[1]);
    } catch {
      fail(`${route}: structured data (JSON-LD) is not valid JSON`);
    }
  }
  if (siteUrl) {
    const expected = new URL(route, siteUrl).href;
    if (!html.includes(`<link rel="canonical" href="${expected}"`)) fail(`${route}: canonical link should be ${expected}`);
  }
}

if (!existsSync(join(dist, "404.html"))) fail("404.html was not generated");

// Every calculator page needs its interactive code to be bundled.
for (const calculator of calculators) {
  const file = pageFile(calculatorPath(calculator.slug));
  if (existsSync(file) && !/<script[^>]*type="module"/.test(read(file))) {
    fail(`${calculatorPath(calculator.slug)}: no module script found (the calculator would not work)`);
  }
}

// Whole-site checks: no ad code yet, and internal links/assets must resolve.
const AD_CODE = /adsbygoogle|ca-pub-|pagead2\.googlesyndication|googlesyndication\.com/;
for (const file of listFiles(dist).filter((f) => f.endsWith(".html"))) {
  const html = read(file);
  const label = file.slice(dist.length);
  if (AD_CODE.test(html)) fail(`${label}: contains ad code, but ads are not enabled yet`);
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url = match[1];
    if (!url.startsWith("/") || url.startsWith("//")) continue;
    if (!resolveLocal(url)) fail(`${label}: broken internal reference ${url}`);
  }
}

// sitemap.xml and robots.txt
const sitemapFile = join(dist, "sitemap.xml");
const robotsFile = join(dist, "robots.txt");
if (!existsSync(sitemapFile)) fail("sitemap.xml was not generated");
if (!existsSync(robotsFile)) fail("robots.txt was not generated");
if (siteUrl && existsSync(sitemapFile)) {
  const sitemap = read(sitemapFile);
  for (const route of routes) {
    if (!sitemap.includes(`<loc>${new URL(route, siteUrl).href}</loc>`)) fail(`sitemap.xml is missing ${route}`);
  }
}
if (siteUrl && existsSync(robotsFile) && !read(robotsFile).includes(`Sitemap: ${new URL("/sitemap.xml", siteUrl).href}`)) {
  fail("robots.txt is missing the Sitemap line");
}

// ads.txt is optional. When it exists, every line must be a well-formed Google AdSense line,
// so a typo in the publisher ID or a stray ad network cannot be deployed unnoticed.
const adsTxtFile = join(dist, "ads.txt");
if (existsSync(adsTxtFile)) {
  const lines = read(adsTxtFile).split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== "" && !line.startsWith("#"));
  if (lines.length === 0) fail("ads.txt is empty");
  for (const line of lines) {
    if (!/^google\.com, pub-\d{16}, DIRECT, f08c47fec0942fa0$/.test(line)) {
      fail(`ads.txt: not a valid Google AdSense line: "${line}"`);
    }
  }
}

if (errors.length > 0) {
  console.error(`verify-dist: ${errors.length} problem(s) found`);
  for (const error of errors) console.error(` - ${error}`);
  process.exit(1);
}
console.log(`verify-dist: ${routes.length} pages OK${siteUrl ? " (canonical and sitemap checked)" : ""}`);
