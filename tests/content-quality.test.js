import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { calculators } from "../src/data/calculators.js";
import { josaFor } from "../src/lib/korean.js";

// 내부 품질 기준입니다. Google이 정한 공식 최소 기준이 아니라, 내용이 얇거나 복제된 페이지를
// 자동으로 걸러 내기 위한 이 프로젝트의 점검 규칙입니다.
const root = new URL("../", import.meta.url).pathname;
const pagesDir = join(root, "src/pages/calculators");

function load(slug) {
  const result = spawnSync("node", ["scripts/page-content.mjs", join(pagesDir, `${slug}.astro`)], { cwd: root, encoding: "utf8" });
  assert.equal(result.status, 0, `${slug}: ${result.stderr}`);
  return JSON.parse(result.stdout);
}

const pages = Object.fromEntries(
  readdirSync(pagesDir).filter((n) => n.endsWith(".astro")).map((n) => n.replace(/\.astro$/, "")).map((slug) => [slug, load(slug)])
);

function allText(content) {
  const parts = [content.intro, ...content.howTo, ...content.notes];
  for (const section of content.sections) {
    parts.push(section.title, ...(section.paragraphs ?? []), ...(section.formulas ?? []), ...(section.list ?? []));
    if (section.table) parts.push(...section.table.rows.flat());
  }
  for (const item of content.faq) parts.push(item.q, item.a);
  return parts.join("\n");
}

for (const [slug, content] of Object.entries(pages)) {
  test(`${slug}: 설명 구성(소개·사용방법·설명·FAQ·참고사항)이 갖춰져 있음`, () => {
    assert.ok(content.intro.length >= 40 && content.intro.length <= 320, `intro ${content.intro.length}자`);
    assert.ok(content.howTo.length >= 3, "사용 방법 3단계 이상");
    assert.ok(content.sections.length >= 3, "설명 섹션 3개 이상");
    assert.ok(content.faq.length >= 3, "FAQ 3개 이상");
    assert.ok(content.notes.length >= 2, "참고사항 2개 이상");
    for (const section of content.sections) assert.ok(section.title && section.title.length >= 4, "섹션 제목");
    for (const item of content.faq) {
      assert.ok(item.q.endsWith("?"), `질문 형식: ${item.q}`);
      assert.ok(item.a.length >= 30, `FAQ 답변이 너무 짧음: ${item.q}`);
    }
  });

  test(`${slug}: 본문 분량이 충분함 (내부 기준 1,400자 이상)`, () => {
    const length = allText(content).replace(/\s/g, "").length;
    assert.ok(length >= 1400, `본문 ${length}자`);
  });

  test(`${slug}: 빈 값, 과장·보장 표현, 임시 문구가 없음`, () => {
    const text = allText(content);
    assert.doesNotMatch(text, /undefined|NaN|\[object|TODO|lorem|준비 중입니다/i);
    assert.doesNotMatch(text, /100% 정확|완벽하게 정확|무조건|반드시 이득|최고의 계산기|보장합니다|확실히 승인|수익을 보장/);
  });
}

test("페이지 사이에 같은 문장이 복사되어 있지 않음 (30자 이상 문장)", () => {
  const seen = new Map();
  for (const [slug, content] of Object.entries(pages)) {
    const sentences = allText(content).split(/(?<=[.?!])\s+|\n/).map((s) => s.trim()).filter((s) => s.length >= 30);
    for (const sentence of new Set(sentences)) {
      if (seen.has(sentence)) assert.fail(`같은 문장이 ${seen.get(sentence)} 와 ${slug} 에 모두 있음: ${sentence}`);
      seen.set(sentence, slug);
    }
  }
});

test("모든 계산기의 소개 문장과 메타 설명이 서로 다름", () => {
  for (const calculator of calculators) {
    assert.notEqual(pages[calculator.slug].intro, calculator.description, calculator.slug);
  }
});

test("모든 계산기에 설명 페이지 내용이 있음", () => {
  assert.deepEqual(Object.keys(pages).sort(), calculators.map((c) => c.slug).sort());
});

test("숫자·금액·퍼센트·날짜 뒤의 조사가 받침에 맞음", () => {
  const pairs = { 은: "은/는", 는: "은/는", 이: "이/가", 가: "이/가", 을: "을/를", 를: "을/를", 과: "과/와", 와: "과/와" };
  const problems = [];
  for (const [slug, content] of Object.entries(pages)) {
    const text = allText(content);
    for (const match of text.matchAll(/(\d|원|%|\d일 \([일월화수목금토]\))(은|는|이|가|을|를|과|와)(?=[\s.,;:'"」]|$)/g)) {
      const before = text.slice(0, match.index + match[1].length);
      const expected = josaFor(before, pairs[match[2]]);
      if (expected !== match[2]) problems.push(`${slug}: ...${text.slice(Math.max(0, match.index - 14), match.index + 3)}... → '${expected}'이어야 함`);
    }
  }
  assert.deepEqual(problems, []);
});

// 참고 자료 링크는 실제로 열어서 내용을 확인한 공식 사이트만 허용합니다.
// 새 출처를 추가하려면 링크를 직접 열어 확인한 뒤 이 목록에 도메인을 추가하세요. (AI가 기억으로 만든 주소 금지)
const ALLOWED_SOURCE_HOSTS = new Set([
  "health.kdca.go.kr", // 질병관리청 국가건강정보포털
  "www.kosso.or.kr", // 대한비만학회
  "opinion.lawmaking.go.kr", // 법제처 국민참여입법센터(법령해석례)
  "www.law.go.kr", // 국가법령정보센터
  "www.kats.go.kr", // 국가기술표준원
  "www.nts.go.kr", // 국세청
  "m.korea.kr", // 대한민국 정책브리핑(정부 보도자료)
  "www.index.go.kr" // e-나라지표(국가 공식 통계 지표)
]);

test("참고 자료: https 공식 사이트만, 이름과 설명이 있고 중복되지 않음", () => {
  for (const [slug, content] of Object.entries(pages)) {
    const urls = new Set();
    for (const source of content.sources ?? []) {
      const url = new URL(source.url);
      assert.equal(url.protocol, "https:", `${slug}: ${source.url}`);
      assert.ok(ALLOWED_SOURCE_HOSTS.has(url.hostname), `${slug}: 허용되지 않은 출처 ${url.hostname}`);
      assert.ok(source.name.length >= 4, `${slug}: 출처 이름`);
      assert.ok(source.note.length >= 30, `${slug}: 출처 설명이 너무 짧음`);
      assert.ok(!urls.has(source.url), `${slug}: 같은 출처가 두 번 있음`);
      urls.add(source.url);
    }
  }
});

test("법령·건강·단위 기준에 의존하는 계산기에는 공식 참고 자료가 있음", () => {
  for (const slug of ["bmi", "age", "interest", "area", "unit-converter"]) {
    assert.ok((pages[slug].sources ?? []).length >= 1, `${slug}에 참고 자료가 없음`);
  }
});

test("BMI 설명: 분류가 반올림 전 값 기준이라는 설명이 있음", () => {
  const text = allText(pages.bmi);
  assert.match(text, /반올림하기 전의 실제 값/);
  assert.doesNotMatch(text, /22\.9가 되는/);
});
