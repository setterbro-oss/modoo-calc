// Whole-site Gemini proofreading split over several mornings (one batch per day), so the free
// quota and the follow-up checking are spread out. Results go to one GitHub issue as a comment
// per batch; Claude reads that comment, verifies each point and fixes only confirmed ones.
// Besides pages, the last batch covers search titles/descriptions and calculator error messages,
// which the per-PR review never sees.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { calculators } from "../src/data/calculators.js";
import { SITE } from "../src/data/site.js";
import { pagePaths } from "./live-check.mjs";
import { MAX_PAGES, pageTarget, reviewTargets, renderComment, report } from "./gemini-review.mjs";

export const META_TARGET = "검색 결과 제목·설명 모음";
export const MESSAGES_TARGET = "계산기 오류 안내 문구 모음";
export const ISSUE_TITLE = "Gemini 사이트 전체 검토 결과";

export function batches() {
  const pages = pagePaths();
  const list = [];
  for (let i = 0; i < pages.length; i += MAX_PAGES) list.push(pages.slice(i, i + MAX_PAGES));
  const last = list[list.length - 1];
  if (last.length + 2 <= MAX_PAGES) last.push(META_TARGET, MESSAGES_TARGET);
  else list.push([META_TARGET, MESSAGES_TARGET]);
  return list;
}

// Day number of the plan in Korea time (0 = start date). Out of range means nothing to do.
export function batchIndex(startDate, now = new Date()) {
  const kstToday = new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  return Math.round((Date.parse(`${kstToday}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86400000);
}

export function metaText() {
  const lines = [`사이트 이름: ${SITE.name}`, `사이트 표어: ${SITE.tagline}`, ""];
  for (const c of calculators) {
    lines.push(`[${c.slug}]`, `페이지 제목: ${c.title}`, `검색 결과 제목: ${c.seoTitle ?? c.title}`, `검색 결과 설명: ${c.description}`, "");
  }
  return lines.join("\n").trim();
}

const ERROR_TEXT = /(?:Error|error)\(\s*(["'`])((?:(?!\1)[^\\]|\\.)*?[가-힣](?:(?!\1)[^\\]|\\.)*?)\1/g;

export function messagesText(libDir = new URL("../src/lib/", import.meta.url).pathname) {
  const lines = [];
  for (const name of readdirSync(libDir).filter((file) => file.endsWith(".js")).sort()) {
    const source = readFileSync(join(libDir, name), "utf8");
    const found = [...new Set([...source.matchAll(ERROR_TEXT)].map((match) => match[2]))];
    if (found.length) lines.push(`[${name}]`, ...found, "");
  }
  return lines.join("\n").trim();
}

function target(item, dist) {
  if (item === META_TARGET) return { path: META_TARGET, text: metaText() };
  if (item === MESSAGES_TARGET) return { path: MESSAGES_TARGET, text: messagesText() };
  return pageTarget(dist, item);
}

async function postToIssue(markdown) {
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repo } = process.env;
  if (!token || !repo) return "GitHub 토큰이 없어 작업 기록에만 출력";
  const headers = { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "content-type": "application/json" };
  const api = `https://api.github.com/repos/${repo}/issues`;
  const open = await fetch(`${api}?state=open&per_page=100`, { headers }).then((r) => r.json()).catch(() => []);
  let issue = Array.isArray(open) ? open.find((i) => !i.pull_request && i.title === ISSUE_TITLE) : null;
  if (!issue) {
    const body = "Gemini 무료 API로 사이트 전체 글을 며칠에 나눠 검토한 결과를 모으는 곳입니다. Claude가 각 지적을 공식 출처와 계산 코드로 확인한 뒤 맞는 것만 PR로 고칩니다. 모두 처리되면 닫아도 됩니다.";
    const res = await fetch(api, { method: "POST", headers, body: JSON.stringify({ title: ISSUE_TITLE, body }) });
    issue = await res.json();
    if (!issue?.number) return `이슈 생성 실패: HTTP ${res.status}`;
  }
  const res = await fetch(`${api}/${issue.number}/comments`, { method: "POST", headers, body: JSON.stringify({ body: markdown }) });
  return `이슈 #${issue.number}에 댓글 작성: HTTP ${res.status}`;
}

async function main() {
  const plan = batches();
  const index = process.env.BATCH ? Number(process.env.BATCH) - 1 : batchIndex(process.env.START_DATE ?? "2026-12-16");
  if (!Number.isInteger(index) || index < 0 || index >= plan.length) return report(`사이트 전체 검토: 오늘은 예정된 묶음이 없음 (전체 ${plan.length}묶음)`);
  const key = process.env.GEMINI_API_KEY;
  if (!key) return report("사이트 전체 검토: GEMINI_API_KEY 비밀값이 없어 건너뜀");
  const dist = process.env.DIST ?? "dist";
  const outcome = await reviewTargets(plan[index].map((item) => target(item, dist)), key);
  if (outcome.error) return report(`사이트 전체 검토 ${index + 1}/${plan.length}: ${outcome.error}`);
  const markdown = renderComment({ ...outcome, title: `Gemini 사이트 전체 검토 ${index + 1}/${plan.length}묶음` });
  report(markdown);
  console.log(await postToIssue(markdown));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => console.log(`사이트 전체 검토 중 오류: ${String(error?.message ?? error).slice(0, 300)}`));
}
