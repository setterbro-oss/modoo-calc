import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Guard against the page re-implementing the calculation inline. Tests only
// cover src/lib, so the page must call that code instead of its own copy.
const indexSource = readFileSync(new URL("../src/pages/index.astro", import.meta.url), "utf8");

test("index.astro는 src/lib의 계산 함수를 사용", () => {
  assert.match(indexSource, /from "\.\.\/lib\/discount\.js"/);
  assert.match(indexSource, /calculateDiscount\(/);
});

test("index.astro에 계산식을 직접 쓰지 않음", () => {
  assert.doesNotMatch(indexSource, /Math\.round\(/);
  assert.doesNotMatch(indexSource, /1\s*-\s*rate/);
});

test("소스에 광고 코드가 없음 (광고는 승인 후 별도 단계에서 추가)", () => {
  for (const file of ["../src/pages/index.astro", "../src/pages/about.astro", "../src/pages/privacy.astro"]) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(source, /adsbygoogle|ca-pub-|googlesyndication/);
  }
});
