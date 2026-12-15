// Checks the live site (default https://ever-calc.com) in a real browser after a deploy.
// - Takes a full-page screenshot of every page at phone and desktop width.
// - Fails on: non-200 pages, horizontal scrolling on phones, layout shift (CLS) above 0.1,
//   JavaScript errors, requests to other sites (no analytics/ads are expected yet),
//   missing http -> https redirect, wrong 404 status, missing robots.txt or sitemap.xml.
// It never clicks anything and loads no ads. Results: reports/live-check/ (report.json, *.png).
import { mkdir, writeFile, appendFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { calculators, calculatorPath } from "../src/data/calculators.js";
import { STATIC_PAGES } from "../src/data/site.js";

export const VIEWPORTS = {
  // Phone width without Chromium's mobile emulation: with isMobile the layout-shift API reports nothing
  // and a too-wide page is zoomed out instead of overflowing, which would hide both problems.
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 },
  desktop: { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 }
};

// Internal limits (not Google rules): CLS 0.1 is web.dev's "good" threshold.
export const LIMITS = { cls: 0.1, overflowPx: 1 };

// Hosts that may be requested besides the site itself. Empty until ads are approved and added on purpose.
export const ALLOWED_THIRD_PARTY_HOSTS = [];

export function pagePaths() {
  return ["/", ...calculators.map((c) => calculatorPath(c.slug)), ...STATIC_PAGES.map((p) => p.path)];
}

export const TEXT_BEGIN = "=====PAGE-TEXT-BEGIN";
export const TEXT_END = "=====PAGE-TEXT-END=====";

export function textFileName(path) {
  return `${path === "/" ? "home" : path.replace(/^\/|\/$/g, "").replace(/\//g, "_")}.txt`;
}

// Splits a job log back into { path: text } using the markers above (GitHub prefixes each log line with a timestamp).
export function parsePageTexts(log) {
  const lines = log.split("\n").map((line) => line.replace(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z ?/, ""));
  const pages = {};
  let current = null;
  for (const line of lines) {
    if (line.startsWith(TEXT_BEGIN)) {
      current = line.slice(TEXT_BEGIN.length).trim();
      pages[current] = [];
    } else if (line.startsWith(TEXT_END)) {
      current = null;
    } else if (current) {
      pages[current].push(line);
    }
  }
  return Object.fromEntries(Object.entries(pages).map(([path, body]) => [path, body.join("\n").trim()]));
}

export function fileName(path, device) {
  const name = path === "/" ? "home" : path.replace(/^\/|\/$/g, "").replace(/\//g, "_");
  return `${name}-${device}.png`;
}

// Turns one page measurement into a list of problems (empty list = page is fine).
export function problemsFor(result, siteHost) {
  const problems = [];
  if (result.status !== 200) problems.push(`HTTP ${result.status}`);
  if (result.overflowPx > LIMITS.overflowPx) problems.push(`가로 스크롤 ${result.overflowPx}px`);
  if (result.cls > LIMITS.cls) problems.push(`CLS ${result.cls.toFixed(3)}`);
  for (const error of result.errors) problems.push(`JS 오류: ${error}`);
  for (const host of result.hosts) {
    if (host !== siteHost && !ALLOWED_THIRD_PARTY_HOSTS.includes(host)) problems.push(`외부 요청: ${host}`);
  }
  return problems;
}

async function measure(context, url) {
  const page = await context.newPage();
  const errors = [];
  const hosts = new Set();
  page.on("pageerror", (error) => errors.push(String(error.message ?? error).slice(0, 200)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text().slice(0, 200));
  });
  page.on("request", (request) => {
    const requestUrl = new URL(request.url());
    if (requestUrl.protocol.startsWith("http")) hosts.add(requestUrl.hostname);
  });
  const response = await page.goto(url, { waitUntil: "load", timeout: 30000 });
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const metrics = await page.evaluate(() => ({
    cls: window.__liveCheckCls ?? 0,
    overflowPx: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
    title: document.title
  }));
  // Visible text of the main content for outside proofreading. FAQ answers sit in closed <details>,
  // so they are opened first (after the layout metrics above, so CLS/overflow are not affected).
  metrics.text = await page.evaluate(() => {
    for (const item of document.querySelectorAll("details")) item.open = true;
    return (document.querySelector("main") ?? document.body).innerText;
  });
  return { page, status: response ? response.status() : 0, errors, hosts: [...hosts], ...metrics };
}

async function main() {
  const base = (process.env.SITE_URL ?? "https://ever-calc.com").replace(/\/$/, "");
  const siteHost = new URL(base).hostname;
  const outDir = process.argv[2] ?? "reports/live-check";
  await mkdir(join(outDir, "text"), { recursive: true });
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  const report = { base, checkedAt: new Date().toISOString(), pages: [], site: [] };
  const failures = [];

  for (const [device, options] of Object.entries(VIEWPORTS)) {
    const context = await browser.newContext({ ...options, locale: "ko-KR" });
    await context.addInitScript(() => {
      window.__liveCheckCls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__liveCheckCls += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    for (const path of pagePaths()) {
      let entry;
      try {
        const result = await measure(context, base + path);
        const file = fileName(path, device);
        await result.page.screenshot({ path: join(outDir, file), fullPage: true });
        await result.page.close();
        if (device === "desktop") {
          const textFile = textFileName(path);
          await writeFile(join(outDir, "text", textFile), `${base}${path}\n\n${result.text}\n`);
          // Also printed to the job log between markers, so the text can be read without downloading artifacts.
          console.log(`${TEXT_BEGIN} ${path}\n${result.text}\n${TEXT_END}`);
        }
        entry = { path, device, file, status: result.status, cls: Number(result.cls.toFixed(4)), overflowPx: result.overflowPx, errors: result.errors, hosts: result.hosts, title: result.title };
        entry.problems = problemsFor(entry, siteHost);
      } catch (error) {
        entry = { path, device, problems: [`열기 실패: ${String(error.message ?? error).slice(0, 200)}`] };
      }
      report.pages.push(entry);
      for (const problem of entry.problems) failures.push(`${device} ${path}: ${problem}`);
    }
    await context.close();
  }
  await browser.close();

  // Site-level checks with plain HTTP requests.
  const siteChecks = [
    async () => {
      const res = await fetch(`http://${siteHost}/`, { redirect: "manual" });
      const location = res.headers.get("location") ?? "";
      return { name: "http → https 리디렉션", ok: [301, 302, 307, 308].includes(res.status) && location.startsWith(`https://${siteHost}`), detail: `${res.status} ${location}` };
    },
    async () => {
      const res = await fetch(`${base}/this-page-should-not-exist-${Date.now()}/`, { redirect: "manual" });
      return { name: "없는 주소는 404", ok: res.status === 404, detail: String(res.status) };
    },
    async () => {
      const res = await fetch(`${base}/robots.txt`);
      const text = await res.text();
      const blocksAds = /user-agent:\s*(mediapartners-google|google-display-ads-bot)[\s\S]*?disallow:\s*\/\s*$/im.test(text);
      return { name: "robots.txt 200, 광고 크롤러 차단 없음", ok: res.status === 200 && !blocksAds, detail: `${res.status}` };
    },
    async () => {
      const res = await fetch(`${base}/sitemap.xml`);
      const text = await res.text();
      return { name: "sitemap.xml 200", ok: res.status === 200 && text.includes("<urlset"), detail: String(res.status) };
    }
  ];
  for (const check of siteChecks) {
    let result;
    try {
      result = await check();
    } catch (error) {
      result = { name: "사이트 점검", ok: false, detail: String(error.message ?? error).slice(0, 200) };
    }
    report.site.push(result);
    if (!result.ok) failures.push(`${result.name}: ${result.detail}`);
  }

  report.failures = failures;
  await writeFile(join(outDir, "report.json"), JSON.stringify(report, null, 2));

  const lines = [
    `## 실제 사이트 점검 (${base})`,
    "",
    failures.length === 0 ? "문제 없음" : `문제 ${failures.length}건`,
    "",
    ...failures.map((failure) => `- ${failure}`),
    "",
    "| 페이지 | 기기 | HTTP | CLS | 가로 넘침 | 외부 요청 |",
    "|---|---|---|---|---|---|",
    ...report.pages.map((p) => `| ${p.path} | ${p.device} | ${p.status ?? "-"} | ${p.cls ?? "-"} | ${p.overflowPx ?? "-"} | ${(p.hosts ?? []).filter((h) => h !== siteHost).join(", ") || "없음"} |`),
    "",
    ...report.site.map((s) => `- ${s.ok ? "통과" : "실패"}: ${s.name} (${s.detail})`)
  ];
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`);
  console.log(lines.join("\n"));
  if (failures.length > 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
