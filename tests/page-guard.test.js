import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const read = (relative) => readFileSync(join(root, relative), "utf8");

function walk(dir) {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const relative = join(dir, name);
    return statSync(join(root, relative)).isDirectory() ? walk(relative) : [relative];
  });
}

const calculatorPages = readdirSync(join(root, "src/pages/calculators")).filter((name) => name.endsWith(".astro"));

test("계산기 페이지가 1개 이상 존재", () => {
  assert.ok(calculatorPages.length >= 1);
});

for (const page of calculatorPages) {
  const source = read(`src/pages/calculators/${page}`);

  test(`${page}: src/lib의 계산 코드를 불러와 사용`, () => {
    assert.match(source, /from "\.\.\/\.\.\/lib\/[a-z]+\.js"/);
  });

  test(`${page}: 페이지 안에 계산식을 직접 쓰지 않음 (Math.round 등)`, () => {
    assert.doesNotMatch(source, /Math\.(round|floor|ceil|trunc|pow)\(/);
    assert.doesNotMatch(source, /\beval\(|new Function\(/);
  });

  test(`${page}: 공통 레이아웃과 계산 설명·FAQ를 사용`, () => {
    assert.match(source, /<CalculatorPage/);
    assert.match(source, /const sections = \[/);
    assert.match(source, /const faq = \[/);
  });
}

test("소스 어디에도 광고 코드가 없음 (광고는 승인 후 별도 단계에서 추가)", () => {
  for (const file of walk("src").filter((f) => /\.(astro|js|css|md)$/.test(f))) {
    assert.doesNotMatch(read(file), /adsbygoogle|ca-pub-|googlesyndication/, file);
  }
});

test("외부 스크립트·추적 코드를 불러오지 않음", () => {
  for (const file of walk("src").filter((f) => /\.(astro|js)$/.test(f))) {
    assert.doesNotMatch(read(file), /<script[^>]+src="https?:/i, file);
    assert.doesNotMatch(read(file), /googletagmanager|google-analytics|gtag\(/i, file);
  }
});

test("localStorage·쿠키를 사용하지 않음 (개인정보처리방침과 일치)", () => {
  for (const file of walk("src").filter((f) => /\.(astro|js)$/.test(f))) {
    assert.doesNotMatch(read(file), /localStorage|sessionStorage|document\.cookie/, file);
  }
});

test("사이트 이름 뒤에 조사를 직접 붙이지 않음 (josa 함수를 사용)", () => {
  // "모든 계산기은" 같은 오류를 막기 위해 {SITE.name} 바로 뒤에 은/는/이/가/을/를/과/와가 오면 안 됩니다.
  for (const file of walk("src").filter((f) => /\.(astro|js)$/.test(f))) {
    assert.doesNotMatch(read(file), /SITE\.name\}?[은는이가을를과와](?![가-힣]*다)/, file);
  }
});
