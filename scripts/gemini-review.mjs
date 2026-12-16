// Sends the text of changed pages to the Gemini API (free tier) for a Korean proofreading pass
// and posts the result as one PR comment that Claude reads and verifies before fixing anything.
//
// Safety rules built in:
// - Only the public page text from the built site (dist/) is sent. Never the key, never other data.
// - At most MAX_PAGES pages per run, one request at a time with a pause, no retry loops.
// - A finding is kept only if its quote really appears in the page text (drops invented quotes).
// - Missing key, quota errors or API changes end the run quietly with a note; the site is never affected.
// - The API key is read from the environment and is never printed.
import { readFileSync, existsSync, appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const MAX_PAGES = 6;
export const MAX_FINDINGS_PER_PAGE = 8;
export const MAX_TEXT_CHARS = 9000;
export const COMMENT_MARKER = "<!-- gemini-review -->";
export const SELF_TEST_PAGE = "/calculators/percent/";
export const RETRY_WAIT_MS = 30000;
const API = "https://generativelanguage.googleapis.com/v1beta";
const STATIC_PAGES = ["about", "privacy", "terms", "contact"];

// Maps changed repository files to site routes. Shared files (layouts, data, lib) are not mapped:
// they would pull in every page and spend the free quota on unchanged text.
export function changedPagePaths(files) {
  const routes = new Set();
  let selfTest = false;
  for (const file of files) {
    const calc = /^src\/pages\/calculators\/([a-z0-9-]+)\.astro$/.exec(file);
    if (calc) routes.add(`/calculators/${calc[1]}/`);
    else if (file === "src/pages/index.astro") routes.add("/");
    else {
      const page = /^src\/pages\/([a-z]+)\.astro$/.exec(file);
      if (page && STATIC_PAGES.includes(page[1])) routes.add(`/${page[1]}/`);
    }
    if (file === "scripts/gemini-review.mjs" || file === ".github/workflows/gemini-review.yml") selfTest = true;
  }
  if (routes.size === 0 && selfTest) routes.add(SELF_TEST_PAGE);
  return [...routes].slice(0, MAX_PAGES);
}

export function parsePagesInput(input) {
  return String(input ?? "")
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter((item) => /^\/([a-z0-9-]+\/)*$/.test(item))
    .slice(0, MAX_PAGES);
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };

// Turns a built page into the text a reader sees inside <main> (FAQ answers included).
export function htmlToText(html) {
  const main = /<main[\s\S]*?>([\s\S]*?)<\/main>/i.exec(html)?.[1] ?? html;
  return main
    .replace(/<(script|style|svg|noscript)[\s\S]*?<\/\1>/gi, "")
    .replace(/<(br|\/p|\/li|\/h[1-6]|\/tr|\/summary|\/div|\/dt|\/dd|\/section|\/details|\/ol|\/ul|\/table|\/caption)\b[^>]*>/gi, "\n")
    .replace(/<\/(td|th)>/gi, " | ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+|#39);/gi, (match, code) => {
      if (code[0] === "#") {
        const value = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(value) ? String.fromCodePoint(value) : match;
      }
      return ENTITIES[code.toLowerCase()] ?? match;
    })
    .split("\n")
    .map((line) => line.replace(/[ \t ]+/g, " ").trim())
    .filter((line, index, lines) => line !== "" || (index > 0 && lines[index - 1] !== ""))
    .join("\n")
    .trim();
}

export function normalize(text) {
  return String(text ?? "")
    .replace(/[ \s]+/g, " ")
    .replace(/^["'“”‘’`\s]+|["'“”‘’`\s]+$/g, "")
    .trim();
}

// Keeps only findings whose quote exists in the page text.
export function verifyFindings(findings, pageText) {
  const haystack = normalize(pageText);
  const kept = [];
  const dropped = [];
  for (const finding of Array.isArray(findings) ? findings : []) {
    const quote = normalize(finding?.quote);
    if (quote.length >= 4 && haystack.includes(quote)) kept.push({ ...finding, quote });
    else dropped.push(finding);
  }
  return { kept: kept.slice(0, MAX_FINDINGS_PER_PAGE), dropped };
}

// Picks a free-tier-friendly model from the ListModels response: newest stable Flash-Lite, else Flash.
export function pickModel(models) {
  const usable = (models ?? []).filter(
    (m) =>
      (m.supportedGenerationMethods ?? []).includes("generateContent") &&
      /^models\/gemini-[\d.]+-flash(-lite)?$/.test(m.name ?? "")
  );
  const version = (name) => Number(/gemini-([\d.]+)-/.exec(name)?.[1].split(".").slice(0, 2).join(".") ?? 0);
  const best = (list) => list.sort((a, b) => version(b.name) - version(a.name))[0]?.name;
  const preview = (models ?? []).filter(
    (m) =>
      (m.supportedGenerationMethods ?? []).includes("generateContent") &&
      /^models\/gemini-[\d.]+-flash(-lite)?-preview$/.test(m.name ?? "")
  );
  return (
    best(usable.filter((m) => m.name.endsWith("-flash-lite"))) ??
    best(usable) ??
    best(preview.filter((m) => m.name.includes("-flash-lite"))) ??
    best(preview) ??
    null
  );
}

export const RULES = `너는 한국어 웹페이지 교정 검토자다. 아래 페이지 글만 근거로 문제를 찾아라.
규칙:
1. 페이지 글에 실제로 있는 문장만 인용한다. quote에는 페이지에서 그대로 복사한 문장(또는 문장의 일부, 10자 이상)을 넣는다. 글에 없는 문장을 만들어 내지 않는다.
2. 찾을 것: 맞춤법·띄어쓰기 오류, 어색한 한국어, 계산 예시 숫자 오류(직접 다시 계산), 같은 페이지 안의 모순(개수·단위·자릿수·용어), 과장이나 단정 표현, 확실한 사실 오류.
3. 숫자와 단위를 붙여 쓰는 표기(170cm, 1kg)와 계산기 별칭은 지적하지 않는다. 검색 순위나 광고 관련 제안은 하지 않는다.
4. 문제가 없으면 findings를 빈 배열로 둔다. 많아도 ${MAX_FINDINGS_PER_PAGE}개까지만, 중요한 것부터.
5. 출력은 JSON 하나만: {"findings":[{"quote":"","type":"","reason":"","suggestion":"","confidence":"확실|아마|의견"}]}. reason과 suggestion은 한국어로 짧게.`;

export function buildPrompt(path, text) {
  // Fixed rules first, page text last: identical prefixes help the API's implicit caching.
  const where = path.startsWith("/") ? `페이지 주소: https://ever-calc.com${path}` : `검토 대상: ${path}`;
  return `${RULES}\n\n${where}\n페이지 글:\n${text.slice(0, MAX_TEXT_CHARS)}`;
}

export function parseFindings(raw) {
  const text = String(raw ?? "").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed?.findings) ? parsed.findings : null;
  } catch {
    return null;
  }
}

const cell = (value) => String(value ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ").trim().slice(0, 300);

export function renderComment({ model, results, skippedNote, title = "Gemini 문장 검토" }) {
  const lines = [
    COMMENT_MARKER,
    `### ${title} (${model ?? "모델 없음"})`,
    "",
    "Gemini 무료 API의 자동 검토입니다. 인용문이 페이지 글에 실제로 없는 지적은 자동으로 버렸습니다. Claude가 공식 출처와 계산 코드로 다시 확인한 뒤에만 반영합니다.",
    ""
  ];
  for (const r of results) {
    lines.push(`#### ${r.path}`);
    if (r.error) lines.push(`검토 실패: ${cell(r.error)}`);
    else if (r.kept.length === 0) lines.push(`문제 없음${r.dropped ? ` (인용문이 글에 없어 버린 지적 ${r.dropped}건)` : ""}`);
    else {
      lines.push("| 인용 문장 | 종류 | 이유 | 제안 | 확신 |", "|---|---|---|---|---|");
      for (const f of r.kept) lines.push(`| ${cell(f.quote)} | ${cell(f.type)} | ${cell(f.reason)} | ${cell(f.suggestion)} | ${cell(f.confidence)} |`);
      if (r.dropped) lines.push("", `인용문이 글에 없어 버린 지적: ${r.dropped}건`);
    }
    lines.push("");
  }
  if (skippedNote) lines.push(skippedNote);
  return lines.join("\n");
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function gemini(path, key, init = {}) {
  const res = await fetch(`${API}/${path}`, { ...init, headers: { "x-goog-api-key": key, "content-type": "application/json" } });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function postComment(markdown) {
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repo, PR_NUMBER: pr } = process.env;
  if (!token || !repo || !pr) return "PR 번호가 없어 댓글을 남기지 않음(작업 기록에만 출력)";
  const api = `https://api.github.com/repos/${repo}/issues/${pr}/comments`;
  const headers = { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "content-type": "application/json" };
  const existing = await fetch(`${api}?per_page=100`, { headers }).then((r) => r.json()).catch(() => []);
  const mine = Array.isArray(existing) ? existing.find((c) => String(c.body ?? "").startsWith(COMMENT_MARKER)) : null;
  const res = mine
    ? await fetch(`https://api.github.com/repos/${repo}/issues/comments/${mine.id}`, { method: "PATCH", headers, body: JSON.stringify({ body: markdown }) })
    : await fetch(api, { method: "POST", headers, body: JSON.stringify({ body: markdown }) });
  return `PR 댓글 ${mine ? "수정" : "작성"}: HTTP ${res.status}`;
}

// Reviews a list of { path, text } targets one at a time. Shared by the PR review and the
// scheduled whole-site review. Returns everything needed for renderComment().
export async function reviewTargets(targets, key) {
  const list = await gemini("models?pageSize=200", key);
  if (list.status !== 200) return { error: `모델 목록 조회 실패(HTTP ${list.status}) ${cell(list.body?.error?.message)}` };
  const model = pickModel(list.body.models);
  if (!model) return { error: "쓸 수 있는 Flash 계열 모델을 찾지 못함" };

  const results = [];
  let skippedNote = "";
  for (const [index, target] of targets.entries()) {
    if (target.error) {
      results.push({ path: target.path, error: target.error, kept: [], dropped: 0 });
      continue;
    }
    if (index > 0) await sleep(7000);
    const request = {
      method: "POST",
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: buildPrompt(target.path, target.text) }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 4096, responseMimeType: "application/json" }
      })
    };
    let res = await gemini(`${model}:generateContent`, key, request);
    // A busy model (503) often clears within seconds: wait and try the same page once more, never more.
    if (res.status === 503) {
      await sleep(RETRY_WAIT_MS);
      res = await gemini(`${model}:generateContent`, key, request);
    }
    if (res.status === 429 || res.status >= 500) {
      skippedNote = `무료 한도 또는 서버 문제(HTTP ${res.status})로 ${targets.slice(index).map((t) => t.path).join(", ")} 검토를 건너뜀.`;
      break;
    }
    if (res.status !== 200) {
      results.push({ path: target.path, error: `HTTP ${res.status} ${res.body?.error?.message ?? ""}`, kept: [], dropped: 0 });
      continue;
    }
    const raw = (res.body?.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? "").join("");
    const findings = parseFindings(raw);
    if (!findings) {
      results.push({ path: target.path, error: "응답을 해석하지 못함", kept: [], dropped: 0 });
      continue;
    }
    const { kept, dropped } = verifyFindings(findings, target.text);
    results.push({ path: target.path, kept, dropped: dropped.length });
  }
  return { model: model.replace("models/", ""), results, skippedNote };
}

export function pageTarget(dist, path) {
  const file = join(dist, path, "index.html");
  if (!existsSync(file)) return { path, error: "빌드 결과에 페이지가 없음" };
  return { path, text: htmlToText(readFileSync(file, "utf8")) };
}

export function report(markdown) {
  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
}

async function main() {
  const key = process.env.GEMINI_API_KEY;
  const dist = process.env.DIST ?? "dist";
  let pages;
  if (process.env.PAGES) pages = parsePagesInput(process.env.PAGES);
  else {
    const diff = execFileSync("git", ["diff", "--name-only", `${process.env.BASE_SHA}...${process.env.HEAD_SHA}`], { encoding: "utf8" });
    pages = changedPagePaths(diff.split("\n").filter(Boolean));
  }
  if (pages.length === 0) return report("Gemini 검토: 바뀐 페이지 글이 없어 건너뜀");
  if (!key) return report("Gemini 검토: GEMINI_API_KEY 비밀값이 없어 건너뜀");
  const outcome = await reviewTargets(pages.map((path) => pageTarget(dist, path)), key);
  if (outcome.error) return report(`Gemini 검토: ${outcome.error}`);
  const markdown = renderComment(outcome);
  report(markdown);
  console.log(await postComment(markdown));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    // Advisory job: report the problem without failing the PR.
    console.log(`Gemini 검토 중 오류: ${String(error?.message ?? error).slice(0, 300)}`);
  });
}
