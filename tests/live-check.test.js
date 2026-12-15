import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pagePaths, fileName, problemsFor, ALLOWED_THIRD_PARTY_HOSTS } from "../scripts/live-check.mjs";
import { calculators } from "../src/data/calculators.js";

test("live-check: 홈, 계산기 전체, 안내 페이지를 모두 점검 대상으로 삼음", () => {
  const paths = pagePaths();
  assert.equal(paths[0], "/");
  for (const c of calculators) assert.ok(paths.includes(`/calculators/${c.slug}/`), c.slug);
  for (const path of ["/about/", "/privacy/", "/terms/", "/contact/"]) assert.ok(paths.includes(path), path);
  assert.equal(new Set(paths).size, paths.length);
});

test("live-check: 스크린샷 파일 이름이 겹치지 않음", () => {
  const names = pagePaths().flatMap((path) => [fileName(path, "mobile"), fileName(path, "desktop")]);
  assert.equal(new Set(names).size, names.length);
  assert.equal(fileName("/", "mobile"), "home-mobile.png");
  assert.equal(fileName("/calculators/bmi/", "desktop"), "calculators_bmi-desktop.png");
});

test("live-check: 문제 판정 (HTTP, 가로 넘침, CLS, JS 오류, 외부 요청)", () => {
  const ok = { status: 200, overflowPx: 0, cls: 0.02, errors: [], hosts: ["ever-calc.com"] };
  assert.deepEqual(problemsFor(ok, "ever-calc.com"), []);
  const bad = { status: 404, overflowPx: 40, cls: 0.2, errors: ["boom"], hosts: ["ever-calc.com", "static.cloudflareinsights.com"] };
  const problems = problemsFor(bad, "ever-calc.com");
  assert.equal(problems.length, 5);
  assert.ok(problems.some((p) => p.includes("cloudflareinsights")));
});

test("live-check: 광고 승인 전에는 외부 요청 허용 목록이 비어 있음", () => {
  assert.deepEqual(ALLOWED_THIRD_PARTY_HOSTS, []);
});

test("live-check 워크플로: 읽기 권한만, 동시 실행 제한, 시간 제한, 결과 보관 기간이 있음", () => {
  const yml = readFileSync(new URL("../.github/workflows/live-site-check.yml", import.meta.url), "utf8");
  assert.match(yml, /permissions:\s*\n\s*contents: read/);
  assert.match(yml, /concurrency:/);
  assert.match(yml, /timeout-minutes: \d+/);
  assert.match(yml, /retention-days: \d+/);
  assert.match(yml, /playwright@\d+\.\d+\.\d+/);
  assert.doesNotMatch(yml, /secrets\./);
});

test("live-check: 로그에서 페이지별 글을 다시 나눠 읽음 (타임스탬프 제거)", async () => {
  const { parsePageTexts, textFileName, TEXT_BEGIN, TEXT_END } = await import("../scripts/live-check.mjs");
  const log = [
    "2026-12-15T01:00:00.0000000Z setup",
    `2026-12-15T01:00:01.1234567Z ${TEXT_BEGIN} /calculators/bmi/`,
    "2026-12-15T01:00:01.1234568Z BMI(체질량지수) 계산기",
    "2026-12-15T01:00:01.1234569Z 키와 몸무게를 입력하면",
    `2026-12-15T01:00:01.1234570Z ${TEXT_END}`,
    `2026-12-15T01:00:02.0000000Z ${TEXT_BEGIN} /`,
    "2026-12-15T01:00:02.0000001Z 모든 계산기",
    `2026-12-15T01:00:02.0000002Z ${TEXT_END}`
  ].join("\n");
  const pages = parsePageTexts(log);
  assert.deepEqual(Object.keys(pages), ["/calculators/bmi/", "/"]);
  assert.equal(pages["/calculators/bmi/"], "BMI(체질량지수) 계산기\n키와 몸무게를 입력하면");
  assert.equal(textFileName("/"), "home.txt");
  assert.equal(textFileName("/calculators/bmi/"), "calculators_bmi.txt");
});
