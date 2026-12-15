import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  changedPagePaths, parsePagesInput, htmlToText, verifyFindings, pickModel, parseFindings,
  buildPrompt, renderComment, MAX_PAGES, SELF_TEST_PAGE, COMMENT_MARKER, RULES
} from "../scripts/gemini-review.mjs";

test("gemini-review: 바뀐 파일을 페이지 주소로 바꾸고, 공용 파일은 제외하고, 최대 개수를 지킴", () => {
  assert.deepEqual(changedPagePaths(["src/pages/calculators/bmi.astro", "src/pages/index.astro", "src/pages/about.astro", "src/layouts/BaseLayout.astro", "src/data/calculators.js", "src/pages/robots.txt.js"]), ["/calculators/bmi/", "/", "/about/"]);
  const many = Array.from({ length: 10 }, (_, i) => `src/pages/calculators/c${i}.astro`);
  assert.equal(changedPagePaths(many).length, MAX_PAGES);
  assert.deepEqual(changedPagePaths(["scripts/gemini-review.mjs"]), [SELF_TEST_PAGE]);
  assert.deepEqual(changedPagePaths(["README.md"]), []);
});

test("gemini-review: 수동 실행 입력은 올바른 주소 형식만 받음", () => {
  assert.deepEqual(parsePagesInput("/calculators/bmi/ /about/, https://evil.example/ ../etc"), ["/calculators/bmi/", "/about/"]);
});

test("gemini-review: 빌드된 HTML에서 본문 글만 뽑음 (접힌 답변·표 포함, 스크립트 제외)", () => {
  const html = `<html><body><header>머리글</header><main><h1>BMI(체질량지수) 계산기</h1><p>키와 몸무게&nbsp;입력 &amp; 계산</p><script>var x="숨김";</script><details><summary>질문?</summary><p>접힌 답변</p></details><table><tr><td>18.5 미만</td><td>저체중</td></tr></table></main><footer>바닥글</footer></body></html>`;
  const text = htmlToText(html);
  assert.match(text, /BMI\(체질량지수\) 계산기/);
  assert.match(text, /키와 몸무게 입력 & 계산/);
  assert.match(text, /접힌 답변/);
  assert.match(text, /18\.5 미만 \| 저체중/);
  assert.doesNotMatch(text, /숨김|머리글|바닥글/);
});

test("gemini-review: 인용문이 실제 글에 있는 지적만 남김 (지어낸 인용 제거)", () => {
  const page = "소수점 둘째 자리에서 반올림한 근삿값입니다.\n정상 체중 범위를 보여줍니다.";
  const { kept, dropped } = verifyFindings([
    { quote: "“소수점 둘째 자리에서 반올림한 근삿값입니다.”", reason: "a" },
    { quote: "총 신청 학점을 넣으세요", reason: "지어냄" },
    { quote: "정상", reason: "너무 짧음" },
    null
  ], page);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].quote, "소수점 둘째 자리에서 반올림한 근삿값입니다.");
  assert.equal(dropped.length, 3);
});

test("gemini-review: 무료 등급에 맞는 최신 안정판 Flash-Lite를 고르고, 없으면 Flash, 그다음 미리보기", () => {
  const m = (name) => ({ name, supportedGenerationMethods: ["generateContent"] });
  assert.equal(pickModel([m("models/gemini-2.5-flash-lite"), m("models/gemini-3.1-flash-lite"), m("models/gemini-3.1-pro"), m("models/gemini-3.5-flash")]), "models/gemini-3.1-flash-lite");
  assert.equal(pickModel([m("models/gemini-2.5-flash"), m("models/gemini-2.5-pro")]), "models/gemini-2.5-flash");
  assert.equal(pickModel([m("models/gemini-4.0-flash-lite-preview")]), "models/gemini-4.0-flash-lite-preview");
  assert.equal(pickModel([{ name: "models/gemini-2.5-flash-lite", supportedGenerationMethods: ["embedContent"] }]), null);
  assert.equal(pickModel([]), null);
});

test("gemini-review: 응답 JSON 해석 (코드 블록 감싸기 허용, 깨진 응답은 null)", () => {
  assert.deepEqual(parseFindings('```json\n{"findings":[{"quote":"가"}]}\n```'), [{ quote: "가" }]);
  assert.deepEqual(parseFindings('{"findings":[]}'), []);
  assert.equal(parseFindings("검토 결과 없음"), null);
});

test("gemini-review: 프롬프트는 고정 규칙이 앞, 페이지 글이 뒤이며 글 길이를 제한함", () => {
  const prompt = buildPrompt("/about/", "가".repeat(20000));
  assert.ok(prompt.startsWith(RULES));
  assert.ok(prompt.length < RULES.length + 9200);
});

test("gemini-review: 댓글은 표시자로 시작하고 표의 세로선을 이스케이프함", () => {
  const md = renderComment({ model: "gemini-x", results: [{ path: "/a/", kept: [{ quote: "a|b", type: "t", reason: "r", suggestion: "s", confidence: "확실" }], dropped: 2 }, { path: "/b/", kept: [], dropped: 0 }] });
  assert.ok(md.startsWith(COMMENT_MARKER));
  assert.match(md, /a\\\|b/);
  assert.match(md, /버린 지적: 2건/);
  assert.match(md, /#### \/b\/\n문제 없음/);
});

test("gemini-review 워크플로: 포크 PR 제외, pull_request_target 미사용, 권한·동시 실행·시간 제한, 키는 비밀값으로만", () => {
  const yml = readFileSync(new URL("../.github/workflows/gemini-review.yml", import.meta.url), "utf8");
  assert.doesNotMatch(yml, /pull_request_target/);
  assert.match(yml, /head\.repo\.full_name == github\.repository/);
  assert.match(yml, /concurrency:/);
  assert.match(yml, /timeout-minutes: \d+/);
  assert.match(yml, /GEMINI_API_KEY: \$\{\{ secrets\.GEMINI_API_KEY \}\}/);
  assert.doesNotMatch(yml, /contents: write/);
  const script = readFileSync(new URL("../scripts/gemini-review.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(script, /console\.log\([^)]*key\b/i);
  assert.doesNotMatch(script, /\?key=/);
});

test("gemini-review: 서버 혼잡(503)은 같은 페이지를 한 번만 다시 시도함 (반복 없음)", async () => {
  const { RETRY_WAIT_MS } = await import("../scripts/gemini-review.mjs");
  const script = readFileSync(new URL("../scripts/gemini-review.mjs", import.meta.url), "utf8");
  assert.ok(RETRY_WAIT_MS >= 10000 && RETRY_WAIT_MS <= 60000);
  assert.equal((script.match(/res = await gemini\(`\$\{model\}:generateContent`/g) ?? []).length, 2);
  assert.doesNotMatch(script, /while\s*\(/);
});
