// Spelling and wording rules that outside reviews found once. They must not come back.
// Each rule: a wrong form, the right form, and why. Only page text sources are scanned.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const root = new URL("../", import.meta.url).pathname;

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return files(full);
    return [".astro", ".js"].includes(extname(full)) ? [full] : [];
  });
}

const SOURCES = [...files(join(root, "src/pages")), ...files(join(root, "src/layouts")), join(root, "src/data/calculators.js"), join(root, "src/data/site.js"), ...files(join(root, "src/lib"))];

export const RULES = [
  { wrong: /근사값/, right: "근삿값", why: "사이시옷 규정(한글 맞춤법 제30항)" },
  { wrong: /퍼센트 포인트/, right: "퍼센트포인트", why: "한 단어로 붙여 씀, 페이지 표기 통일" },
  { wrong: /보다 같거나/, right: "과(와) 같거나", why: "'보다'는 '같다'와 어울리지 않음" },
  { wrong: /글자수/, right: "글자 수", why: "띄어 씀, 계산기 제목과 통일" },
  { wrong: /일주일치/, right: "일주일 치", why: "의존 명사 '치'는 띄어 씀" },
  { wrong: /아무 것/, right: "아무것", why: "한 단어" },
  { wrong: /방문한 기기/, right: "방문자 기기", why: "페이지 표기 통일" },
  { wrong: /날짜를 (함께 )?고칩니다/, right: "날짜를 갱신합니다", why: "오류 정정으로 오해되지 않게" },
  { wrong: /원하는 일 수|직접 입력하는 일 수|칸에 일 수/, right: "일수", why: "일수(日數)는 한 단어" },
  { wrong: /생활에 필요한 모든 계산/, right: "생활에서 자주 하는 계산", why: "제공 범위 과장" },
  { wrong: /'D-\d+'로/, right: "'D-10'으로", why: "받침 있는 소리 뒤 조사 '으로'" },
  { wrong: /%\s인지/, right: "%인지", why: "조사는 앞말에 붙여 씀" },
  { wrong: /약 값/, right: "근삿값", why: "'약값(약의 가격)'으로 읽힘" },
  { wrong: /서구인 기준|WHO\(서구 기준\)/, right: "WHO 국제 기준", why: "WHO 25/30 기준은 국제 일반 기준" },
  { wrong: /30~35 \/ 35 이상/, right: "30~34.9 / 35 이상", why: "경계값 35가 두 구간에 겹침" }
];

test("표기 규칙: 한 번 고친 틀린 표기가 페이지 소스에 다시 들어오지 않음", () => {
  const problems = [];
  for (const file of SOURCES) {
    const text = readFileSync(file, "utf8");
    for (const rule of RULES) {
      const match = rule.wrong.exec(text);
      if (match) problems.push(`${file.replace(root, "")}: "${match[0]}" → "${rule.right}" (${rule.why})`);
    }
  }
  assert.deepEqual(problems, []);
});

test("설명과 코드 일치: 평수 환산은 소수 둘째 자리까지 표시한다고 설명하고 코드도 그렇게 표시함", () => {
  const page = readFileSync(join(root, "src/pages/calculators/area.astro"), "utf8");
  assert.doesNotMatch(page, /둘째 자리에서 반올림해 보여줍니다/);
  assert.match(page, /셋째 자리에서 반올림해 둘째 자리까지/);
  assert.match(page, /formatNumber\(sqmToPyeong\(sqm\), 2, 2\)/);
});

test("설명과 코드 일치: 평균 계산기는 소수 여섯째 자리까지 표시한다고 설명하고 코드도 그렇게 표시함", () => {
  const page = readFileSync(join(root, "src/pages/calculators/average.astro"), "utf8");
  assert.match(page, /소수점 여섯째 자리까지/);
  assert.match(page, /formatNumber\(r\.populationStdDev, 6\)/);
});

test("설명과 코드 일치: 퍼센트 계산기는 넷째 자리까지 표시한다고 설명하고 기본 표시 자릿수도 4임", () => {
  const page = readFileSync(join(root, "src/pages/calculators/percent.astro"), "utf8");
  const number = readFileSync(join(root, "src/lib/number.js"), "utf8");
  assert.match(page, /다섯째 자리에서 반올림해 넷째 자리까지/);
  assert.match(number, /export function formatNumber\(value, maxDigits = 4/);
});

test("설명과 코드 일치: 시간 합산의 입력 한도 설명이 코드와 같음 (시간 5자리, 1,000줄)", () => {
  const page = readFileSync(join(root, "src/pages/calculators/time.astro"), "utf8");
  const lib = readFileSync(join(root, "src/lib/time.js"), "utf8");
  assert.match(page, /최대 99,999시간까지, 한 번에 1,000줄까지/);
  assert.match(lib, /\\d\{1,5\}/);
  assert.match(lib, /parts\.length > 1000/);
});
