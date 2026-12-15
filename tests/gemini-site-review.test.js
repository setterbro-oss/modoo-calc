import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { batches, batchIndex, metaText, messagesText, META_TARGET, MESSAGES_TARGET } from "../scripts/gemini-site-review.mjs";
import { pagePaths } from "../scripts/live-check.mjs";
import { MAX_PAGES } from "../scripts/gemini-review.mjs";
import { calculators } from "../src/data/calculators.js";

test("사이트 전체 검토: 모든 페이지와 제목·설명, 오류 문구를 빠짐없이 한 번씩, 묶음당 최대 개수 이하로 나눔", () => {
  const plan = batches();
  const flat = plan.flat();
  for (const path of pagePaths()) assert.equal(flat.filter((item) => item === path).length, 1, path);
  assert.ok(flat.includes(META_TARGET) && flat.includes(MESSAGES_TARGET));
  for (const batch of plan) assert.ok(batch.length > 0 && batch.length <= MAX_PAGES);
  assert.equal(plan.length, 4);
});

test("사이트 전체 검토: 한국 날짜 기준으로 시작일부터 하루에 한 묶음", () => {
  assert.equal(batchIndex("2026-12-16", new Date("2026-12-15T20:07:00Z")), 0); // 12/16 05:07 KST
  assert.equal(batchIndex("2026-12-16", new Date("2026-12-18T20:07:00Z")), 3); // 12/19 05:07 KST
  assert.equal(batchIndex("2026-12-16", new Date("2026-12-15T10:00:00Z")), -1); // 12/15 19:00 KST
  assert.equal(batchIndex("2026-12-16", new Date("2027-12-15T20:07:00Z")), 365);
});

test("사이트 전체 검토: 제목·설명 모음과 오류 문구 모음을 만듦", () => {
  const meta = metaText();
  for (const c of calculators) assert.ok(meta.includes(c.description), c.slug);
  const messages = messagesText();
  assert.match(messages, /면적은 0 이상 10억 이하로 입력해 주세요\./);
  assert.match(messages, /휴게시간이 출근부터 퇴근까지의 시간보다 길 수 없습니다\./);
  assert.ok(messages.split("\n").length > 50);
});

test("사이트 전체 검토 워크플로: 정해진 날짜에만 예약, 이슈 쓰기 외 쓰기 권한 없음, 시간 제한, 키는 비밀값으로만", () => {
  const yml = readFileSync(new URL("../.github/workflows/gemini-site-review.yml", import.meta.url), "utf8");
  assert.match(yml, /cron: "7 20 15-18 12 \*"/);
  assert.match(yml, /issues: write/);
  assert.doesNotMatch(yml, /contents: write|pull_request_target/);
  assert.match(yml, /timeout-minutes: \d+/);
  assert.match(yml, /GEMINI_API_KEY: \$\{\{ secrets\.GEMINI_API_KEY \}\}/);
});
