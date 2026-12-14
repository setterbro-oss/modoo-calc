import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { calculators, calculatorPath } from "../src/data/calculators.js";
import { STATIC_PAGES } from "../src/data/site.js";

const root = new URL("../", import.meta.url).pathname;
const routes = ["/", ...calculators.map((c) => calculatorPath(c.slug)), ...STATIC_PAGES.map((p) => p.path)];

function page(route, { extra = "", siteUrl = "" } = {}) {
  const canonical = siteUrl ? `<link rel="canonical" href="${new URL(route, siteUrl).href}">` : "";
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>Title ${route}</title>
<meta name="description" content="Description ${route}">${canonical}</head><body><h1>Heading</h1>
<a href="/about/">about</a><script type="module">console.log(1)</script>${extra}
<p>${"본문 ".repeat(900)}</p></body></html>`;
}

function buildMock({ siteUrl = "", mutate } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "dist-"));
  const files = new Map();
  for (const route of routes) files.set(join(route, "index.html"), page(route, { siteUrl }));
  files.set("404.html", page("/404/"));
  const urls = siteUrl ? routes.map((r) => `<url><loc>${new URL(r, siteUrl).href}</loc></url>`).join("") : "";
  files.set("sitemap.xml", `<urlset>${urls}</urlset>`);
  files.set("robots.txt", siteUrl ? `Sitemap: ${new URL("/sitemap.xml", siteUrl).href}\n` : "User-agent: *\n");
  if (mutate) mutate(files);
  for (const [name, content] of files) {
    const target = join(dir, name);
    mkdirSync(join(target, ".."), { recursive: true });
    writeFileSync(target, content);
  }
  return dir;
}

function run(dir, siteUrl = "") {
  return spawnSync("node", ["scripts/verify-dist.mjs", dir], {
    cwd: root, encoding: "utf8", env: { ...process.env, SITE_URL: siteUrl }
  });
}

test("정상적인 빌드 결과는 통과", () => {
  const dir = buildMock();
  const result = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 0, result.stderr);
});

test("SITE_URL이 있으면 canonical과 sitemap도 확인하고 통과", () => {
  const dir = buildMock({ siteUrl: "https://example.com" });
  const result = run(dir, "https://example.com");
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 0, result.stderr);
});

test("페이지가 빠지면 실패", () => {
  const dir = buildMock({ mutate: (files) => files.delete(join("/calculators/age/", "index.html")) });
  const result = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /calculators\/age\/: page was not generated/);
});

test("깨진 내부 링크가 있으면 실패", () => {
  const dir = buildMock({ mutate: (files) => files.set(join("/about/", "index.html"), page("/about/", { extra: '<a href="/nowhere/">x</a>' })) });
  const result = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /broken internal reference \/nowhere\//);
});

test("광고 코드가 들어 있으면 실패", () => {
  const dir = buildMock({ mutate: (files) => files.set(join("/", "index.html"), page("/", { extra: '<ins class="adsbygoogle"></ins>' })) });
  const result = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /contains ad code/);
});

test("제목이 중복되면 실패", () => {
  // /about/ reuses the home page markup, so it has the same <title> as "/"
  const dir = buildMock({ mutate: (files) => files.set(join("/about/", "index.html"), page("/")) });
  const result = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /duplicate <title>/);
});

test("계산기 스크립트가 없으면 실패", () => {
  const dir = buildMock({
    mutate: (files) => files.set(join("/calculators/bmi/", "index.html"), page("/calculators/bmi/").replace('<script type="module">console.log(1)</script>', ""))
  });
  const result = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /no module script/);
});

test("구조화 데이터(JSON-LD)가 깨져 있으면 실패", () => {
  const dir = buildMock({
    mutate: (files) => files.set(join("/about/", "index.html"), page("/about/", { extra: '<script type="application/ld+json">{ not json </script>' }))
  });
  const result = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /not valid JSON/);
});

test("정상적인 구조화 데이터(JSON-LD)는 통과", () => {
  const dir = buildMock({
    mutate: (files) => files.set(join("/about/", "index.html"), page("/about/", { extra: '<script type="application/ld+json">{"@context":"https://schema.org"}</script>' }))
  });
  const result = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 0, result.stderr);
});

test("SITE_URL이 있는데 canonical이 없으면 실패", () => {
  const dir = buildMock({ siteUrl: "" });
  const result = run(dir, "https://example.com");
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /canonical link should be/);
});

test("dist 폴더가 없으면 실패", () => {
  const result = run(join(tmpdir(), "does-not-exist-dist"));
  assert.equal(result.status, 1);
});

test("ads.txt가 없어도 통과하고, 올바른 줄만 있으면 통과", () => {
  const dir = buildMock({
    mutate: (files) => files.set("ads.txt", "# AdSense\ngoogle.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n")
  });
  const result = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 0, result.stderr);
});

test("ads.txt에 형식이 틀린 줄이 있으면 실패", () => {
  for (const line of [
    "google.com, pub-12345, DIRECT, f08c47fec0942fa0",
    "google.com, pub-1234567890123456, RESELLER, f08c47fec0942fa0",
    "example.com, 1234, DIRECT",
    "google.com, ca-pub-1234567890123456, DIRECT, f08c47fec0942fa0"
  ]) {
    const dir = buildMock({ mutate: (files) => files.set("ads.txt", `${line}\n`) });
    const result = run(dir);
    rmSync(dir, { recursive: true });
    assert.equal(result.status, 1, line);
    assert.match(result.stderr, /ads\.txt: not a valid Google AdSense line/, line);
  }
});

test("ads.txt가 비어 있으면 실패", () => {
  const dir = buildMock({ mutate: (files) => files.set("ads.txt", "# comment only\n\n") });
  const result = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /ads\.txt is empty/);
});
