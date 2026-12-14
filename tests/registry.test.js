import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { calculators, CATEGORIES, getCalculator, calculatorPath } from "../src/data/calculators.js";
import { SITE, STATIC_PAGES } from "../src/data/site.js";

const root = new URL("../", import.meta.url).pathname;

test("slug는 소문자 영문·숫자·하이픈이며 중복이 없음", () => {
  const slugs = calculators.map((c) => c.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const slug of slugs) assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test("제목과 설명은 계산기마다 고유하고 적당한 길이", () => {
  const titles = calculators.map((c) => c.title);
  const descriptions = calculators.map((c) => c.description);
  assert.equal(new Set(titles).size, titles.length);
  assert.equal(new Set(descriptions).size, descriptions.length);
  for (const c of calculators) {
    assert.ok(c.title.length >= 6 && c.title.length <= 40, `${c.slug} title length`);
    // 내부 기준: 검색 결과에서 잘리지 않도록 설명을 160자 이내로 유지
    assert.ok(c.description.length >= 50 && c.description.length <= 160, `${c.slug} description length ${c.description.length}`);
    assert.ok(c.short.length > 0);
    assert.ok(c.category in CATEGORIES, `${c.slug} category`);
  }
});

test("seoTitle은 계산기마다 고유하고 검색 결과에서 잘리지 않는 길이", () => {
  const titles = calculators.map((c) => c.seoTitle);
  assert.equal(new Set(titles).size, titles.length);
  for (const c of calculators) {
    assert.ok(c.seoTitle.length >= 15 && c.seoTitle.length <= 50, `${c.slug} seoTitle length ${c.seoTitle.length}`);
    // 사이트 이름이 붙으면 " | 모든 계산기"가 더해지므로 지나치게 길지 않게 유지
    assert.ok(`${c.seoTitle} | ${SITE.name}`.length <= 65, `${c.slug} full title`);
    assert.ok(!/[!?]{2,}|★|☆/.test(c.seoTitle), "과장된 기호 금지");
  }
});

test("사이트 설정: 이름과 문의 이메일", () => {
  assert.equal(SITE.name, "모든 계산기");
  assert.match(SITE.contactEmail, /^[^@\s]+@[^@\s]+\.[^@\s]+$/);
  // 문의 주소는 개인 계정이 아니라 사이트 도메인의 전용 주소를 쓴다(Cloudflare Email Routing으로 전달).
  assert.match(SITE.contactEmail, /@ever-calc\.com$/);
});

test("모든 계산기에 대응하는 페이지 파일이 있고, 고아 페이지가 없음", () => {
  for (const c of calculators) {
    assert.ok(existsSync(join(root, `src/pages/calculators/${c.slug}.astro`)), `${c.slug} page`);
  }
  const files = readdirSync(join(root, "src/pages/calculators")).filter((n) => n.endsWith(".astro"));
  assert.deepEqual(files.map((n) => n.replace(/\.astro$/, "")).sort(), calculators.map((c) => c.slug).sort());
});

test("관련 계산기 링크는 실제로 존재하고 자기 자신이 아님", () => {
  for (const c of calculators) {
    assert.ok(c.related.length >= 2 && c.related.length <= 4, `${c.slug} related count`);
    assert.equal(new Set(c.related).size, c.related.length);
    for (const slug of c.related) {
      assert.ok(getCalculator(slug), `${c.slug} -> ${slug}`);
      assert.notEqual(slug, c.slug);
    }
  }
});

test("모든 계산기가 다른 계산기에서 한 번 이상 링크됨 (고아 페이지 방지)", () => {
  const linked = new Set(calculators.flatMap((c) => c.related));
  for (const c of calculators) assert.ok(linked.has(c.slug), `${c.slug} is never linked`);
});

test("경로 형식과 고정 페이지", () => {
  assert.equal(calculatorPath("age"), "/calculators/age/");
  for (const page of STATIC_PAGES) {
    assert.match(page.path, /^\/[a-z-]+\/$/);
    assert.ok(existsSync(join(root, `src/pages${page.path.slice(0, -1)}.astro`)), page.path);
  }
  assert.ok(SITE.name.length > 0);
  assert.match(SITE.updated, /^\d{4}-\d{2}-\d{2}$/);
});

test("review 필드: 법령·세율·기준 의존 페이지만 두고, 날짜 형식과 점검 항목을 확인", () => {
  const withReview = calculators.filter((c) => c.review);
  assert.deepEqual(withReview.map((c) => c.slug).sort(), ["age", "bmi", "interest", "unit-converter"]);
  const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
  for (const c of withReview) {
    assert.ok(c.review.lastReviewed === null || isDate(c.review.lastReviewed), `${c.slug} lastReviewed`);
    assert.ok(isDate(c.review.nextReview), `${c.slug} nextReview`);
    assert.ok(c.review.topics.length >= 10, `${c.slug} topics`);
    if (c.review.lastReviewed) assert.ok(c.review.nextReview > c.review.lastReviewed, `${c.slug} review order`);
  }
});

test("review: 점검을 마친 페이지는 다음 점검일이 1년 이내이고, 점검 예정일 경과 안내가 레이아웃에 있음", async () => {
  const { readFileSync } = await import("node:fs");
  const layout = readFileSync(new URL("../src/layouts/CalculatorPage.astro", import.meta.url), "utf8");
  assert.match(layout, /review-expired/);
  assert.match(layout, /data-next-review/);
  for (const c of calculators.filter((item) => item.review && item.review.lastReviewed)) {
    const last = new Date(`${c.review.lastReviewed}T00:00:00Z`);
    const next = new Date(`${c.review.nextReview}T00:00:00Z`);
    const days = (next - last) / 86400000;
    assert.ok(days > 0 && days <= 366, `${c.slug}: 다음 점검일은 마지막 점검 후 1년 이내여야 함`);
  }
});
