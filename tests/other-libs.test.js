import test from "node:test";
import assert from "node:assert/strict";
import { analyzeText } from "../src/lib/text.js";
import { splitBill } from "../src/lib/dutch.js";
import { calculateGpa, gradePoint, PASS_FAIL } from "../src/lib/gpa.js";
import { compareUnitPrices } from "../src/lib/unitprice.js";
import { calculateBmi } from "../src/lib/bmi.js";
import { sqmToPyeong, pyeongToSqm } from "../src/lib/area.js";
import { roundHalfUp } from "../src/lib/number.js";

// ---- 글자 수 · 바이트 ----
test("analyzeText: 빈 문자열", () => {
  assert.deepEqual(analyzeText(""), {
    chars: 0, charsWithoutSpaces: 0, codePoints: 0, lines: 0, utf8Bytes: 0, twoByteStyleBytes: 0, graphemeExact: true
  });
});

test("analyzeText: 한글", () => {
  const r = analyzeText("한글");
  assert.equal(r.chars, 2);
  assert.equal(r.utf8Bytes, 6);
  assert.equal(r.twoByteStyleBytes, 4);
});

test("analyzeText: 한글·영문·기호 혼합", () => {
  const r = analyzeText("Hello 세계!");
  assert.equal(r.chars, 9);
  assert.equal(r.charsWithoutSpaces, 8);
  assert.equal(r.utf8Bytes, 13);
  assert.equal(r.twoByteStyleBytes, 11);
  assert.equal(r.lines, 1);
});

test("analyzeText: 줄 수 (LF, CRLF, CR 혼합)", () => {
  assert.equal(analyzeText("a\nb\r\nc").lines, 3);
  assert.equal(analyzeText("a\r\nb").lines, 2);
  assert.equal(analyzeText("a\rb").lines, 2);
  assert.equal(analyzeText("\n").lines, 2);
});

test("analyzeText: 이모지(가족 이모지는 1글자, 코드 포인트 5개, UTF-8 18바이트)", () => {
  const r = analyzeText("👨‍👩‍👧");
  assert.equal(r.chars, 1);
  assert.equal(r.codePoints, 5);
  assert.equal(r.utf8Bytes, 18);
  assert.equal(r.twoByteStyleBytes, 10);
});

test("analyzeText: 분해된 한글(자모)도 1글자", () => {
  const decomposed = "한".normalize("NFD");
  const r = analyzeText(decomposed);
  assert.equal(r.codePoints, 3);
  assert.equal(r.chars, 1);
  assert.equal(r.utf8Bytes, 9);
});

test("analyzeText: Intl.Segmenter가 없는 브라우저에서는 근사값임을 알림", () => {
  const original = Intl.Segmenter;
  try {
    Intl.Segmenter = undefined;
    const family = analyzeText("👨‍👩‍👧");
    assert.equal(family.graphemeExact, false);
    assert.equal(family.chars, 5); // 코드 포인트 기준으로 대체되어 과대 계산됨
    assert.equal(family.utf8Bytes, 18); // 바이트는 영향 없음
    const plain = analyzeText("한글 abc");
    assert.equal(plain.graphemeExact, false);
    assert.equal(plain.chars, 6); // 보통의 글자는 같은 결과
  } finally {
    Intl.Segmenter = original;
  }
  assert.equal(analyzeText("가").graphemeExact, true);
});

test("analyzeText: 잘못된 입력", () => {
  assert.throws(() => analyzeText(null), TypeError);
  assert.throws(() => analyzeText("a".repeat(1_000_001)), RangeError);
});

// ---- 더치페이 ----
test("splitBill: 100,000원 3명 (1원 단위)", () => {
  const r = splitBill(100000, 3, 1);
  assert.deepEqual(r.roundUp, { perPerson: 33334, collected: 100002, surplus: 2 });
  assert.deepEqual(r.roundDown, { perPerson: 33333, collected: 99999, shortfall: 1 });
});

test("splitBill: 100,000원 3명 (100원 단위)", () => {
  const r = splitBill(100000, 3, 100);
  assert.deepEqual(r.roundUp, { perPerson: 33400, collected: 100200, surplus: 200 });
  assert.deepEqual(r.roundDown, { perPerson: 33300, collected: 99900, shortfall: 100 });
});

test("splitBill: 정확히 나누어떨어지면 올림·내림이 같음", () => {
  const r = splitBill(90000, 3, 1000);
  assert.equal(r.roundUp.perPerson, 30000);
  assert.equal(r.roundUp.surplus, 0);
  assert.equal(r.roundDown.perPerson, 30000);
  assert.equal(r.roundDown.shortfall, 0);
});

test("splitBill: 경계값", () => {
  assert.deepEqual(splitBill(0, 5).roundUp, { perPerson: 0, collected: 0, surplus: 0 });
  assert.equal(splitBill(1, 1).roundUp.perPerson, 1);
  assert.equal(splitBill(1, 3, 1).roundUp.perPerson, 1);
  assert.equal(splitBill(1, 3, 1).roundDown.perPerson, 0);
  assert.equal(splitBill(1_000_000_000_000, 7, 1).roundUp.perPerson, 142857142858);
});

test("splitBill: 잘못된 입력", () => {
  assert.throws(() => splitBill(-1, 2), RangeError);
  assert.throws(() => splitBill(1000.5, 2), RangeError);
  assert.throws(() => splitBill(1000, 0), RangeError);
  assert.throws(() => splitBill(1000, 2.5), RangeError);
  assert.throws(() => splitBill(1000, 10001), RangeError);
  assert.throws(() => splitBill(1000, 2, 5), RangeError);
  assert.throws(() => splitBill(1_000_000_000_001, 2), RangeError);
});

test("splitBill: 올림·내림 합계 불변식 (격자 검증)", () => {
  for (const unit of [1, 10, 100, 1000]) {
    for (let total = 0; total <= 5000; total += 37) {
      for (let people = 1; people <= 12; people++) {
        const r = splitBill(total, people, unit);
        assert.equal(r.roundUp.collected - r.roundUp.surplus, total);
        assert.equal(r.roundDown.collected + r.roundDown.shortfall, total);
        assert.ok(r.roundUp.surplus >= 0 && r.roundUp.surplus < people * unit);
        assert.ok(r.roundDown.shortfall >= 0 && r.roundDown.shortfall < people * unit);
        assert.equal(r.roundUp.perPerson % unit, 0);
        assert.equal(r.roundDown.perPerson % unit, 0);
      }
    }
  }
});

// ---- 학점 ----
test("calculateGpa: 4.5 만점", () => {
  const r = calculateGpa([
    { credits: 3, grade: "A+" }, { credits: 3, grade: "B0" }, { credits: 2, grade: "C+" }
  ], "4.5");
  assert.equal(r.gpaText, "3.44"); // 27.5 / 8 = 3.4375
  assert.equal(r.totalCredits, 8);
});

test("calculateGpa: 4.3 만점", () => {
  const r = calculateGpa([
    { credits: 3, grade: "A+" }, { credits: 3, grade: "B0" }, { credits: 2, grade: "C+" }
  ], "4.3");
  assert.equal(r.gpaText, "3.31"); // 26.5 / 8 = 3.3125
});

test("calculateGpa: 소수 셋째 자리 정확히 5이면 올림 (3.125 -> 3.13)", () => {
  const r = calculateGpa([
    { credits: 3, grade: "A0" }, { credits: 3, grade: "B0" }, { credits: 2, grade: "C0" }
  ], "4.5");
  assert.equal(r.gpaText, "3.13"); // 25 / 8
});

test("calculateGpa: P/NP 과목은 평균에서 제외", () => {
  const r = calculateGpa([{ credits: 3, grade: "A+" }, { credits: 3, grade: PASS_FAIL }], "4.5");
  assert.equal(r.gpaText, "4.50");
  assert.equal(r.totalCredits, 3);
  assert.equal(r.excludedCredits, 3);
});

test("calculateGpa: 소수 학점(0.5)과 F", () => {
  const r = calculateGpa([{ credits: 0.5, grade: "A+" }, { credits: 1.5, grade: "F" }], "4.5");
  assert.equal(r.gpaText, "1.13"); // 2.25 / 2 = 1.125
});

test("calculateGpa: 모든 만점 기준의 최고 성적은 만점", () => {
  assert.equal(calculateGpa([{ credits: 3, grade: "A+" }], "4.5").gpa, 4.5);
  assert.equal(calculateGpa([{ credits: 3, grade: "A+" }], "4.3").gpa, 4.3);
  assert.equal(gradePoint("4.3", "D-"), 0.7);
  assert.equal(gradePoint("4.5", "F"), 0);
});

test("calculateGpa: 잘못된 입력", () => {
  assert.throws(() => calculateGpa([], "4.5"), RangeError);
  assert.throws(() => calculateGpa([{ credits: 3, grade: "A+" }], "4.0"), RangeError);
  assert.throws(() => calculateGpa([{ credits: 0, grade: "A+" }], "4.5"), RangeError);
  assert.throws(() => calculateGpa([{ credits: 2.55, grade: "A+" }], "4.5"), RangeError);
  assert.throws(() => calculateGpa([{ credits: 3, grade: "Z" }], "4.5"), RangeError);
  assert.throws(() => calculateGpa([{ credits: 3, grade: "A-" }], "4.5"), RangeError); // 4.5 만점에는 A-가 없음
  assert.throws(() => calculateGpa([{ credits: 3, grade: PASS_FAIL }], "4.5"), RangeError);
  assert.throws(() => calculateGpa([{ credits: "3", grade: "A+" }], "4.5"), RangeError);
});

// ---- 단위당 가격 ----
test("compareUnitPrices: 무게 (100g당)", () => {
  const r = compareUnitPrices([
    { name: "A", price: 1500, quantity: 500, unit: "g" },
    { name: "B", price: 2700, quantity: 1, unit: "kg" }
  ]);
  assert.equal(r.baseLabel, "100g당");
  assert.equal(r.results[0].unitPrice, 300);
  assert.equal(r.results[1].unitPrice, 270);
  assert.equal(r.results[0].isCheapest, false);
  assert.equal(r.results[1].isCheapest, true);
  assert.equal(roundHalfUp(r.results[0].moreExpensivePercent, 1), 11.1);
  assert.equal(r.results[1].moreExpensivePercent, 0);
});

test("compareUnitPrices: 부피 (100ml당)", () => {
  const r = compareUnitPrices([
    { price: 2500, quantity: 1.5, unit: "L" },
    { price: 1800, quantity: 900, unit: "ml" }
  ]);
  assert.equal(r.baseLabel, "100ml당");
  assert.equal(roundHalfUp(r.results[0].unitPrice, 2), 166.67);
  assert.equal(r.results[1].unitPrice, 200);
  assert.equal(r.results[0].isCheapest, true);
});

test("compareUnitPrices: 개수 (1개당), 동률이면 모두 최저", () => {
  const r = compareUnitPrices([
    { price: 9000, quantity: 30, unit: "개" },
    { price: 12000, quantity: 50, unit: "개" },
    { price: 6000, quantity: 25, unit: "개" }
  ]);
  assert.equal(r.baseLabel, "1개당");
  assert.deepEqual(r.results.map((x) => x.unitPrice), [300, 240, 240]);
  assert.deepEqual(r.results.map((x) => x.isCheapest), [false, true, true]);
});

test("compareUnitPrices: 잘못된 입력", () => {
  const ok = { price: 1000, quantity: 1, unit: "kg" };
  assert.throws(() => compareUnitPrices([ok]), RangeError);
  assert.throws(() => compareUnitPrices([ok, { price: 1000, quantity: 1, unit: "L" }]), RangeError);
  assert.throws(() => compareUnitPrices([ok, { price: 0, quantity: 1, unit: "kg" }]), RangeError);
  assert.throws(() => compareUnitPrices([ok, { price: 100, quantity: -1, unit: "kg" }]), RangeError);
  assert.throws(() => compareUnitPrices([ok, { price: 100, quantity: 1, unit: "oz" }]), RangeError);
  assert.throws(() => compareUnitPrices([ok, { price: "100", quantity: 1, unit: "kg" }]), RangeError);
  assert.throws(() => compareUnitPrices(Array(7).fill(ok)), RangeError);
});

// ---- BMI ----
test("calculateBmi: 일반 값과 정상 체중 범위", () => {
  const r = calculateBmi(170, 65);
  assert.equal(r.bmi, 22.5);
  assert.equal(r.key, "normal");
  assert.equal(r.bmiDigits, 1);
  assert.equal(r.normalMinKg, 53.5); // 18.5 x 2.89 = 53.465
  assert.equal(r.normalMaxKg, 66.5); // 23 x 2.89 = 66.47 (23은 포함하지 않는 상한)
});

test("calculateBmi: 분류 경계 (한국 기준 18.5 / 23 / 25 / 30 / 35)", () => {
  assert.equal(calculateBmi(200, 74).bmi, 18.5);
  assert.equal(calculateBmi(200, 74).key, "normal");
  assert.equal(calculateBmi(200, 73.6).key, "underweight"); // 18.4
  assert.equal(calculateBmi(200, 100).bmi, 25);
  assert.equal(calculateBmi(200, 100).key, "obese1");
  assert.equal(calculateBmi(200, 120).key, "obese2"); // 30.0
  assert.equal(calculateBmi(200, 140).key, "obese3"); // 35.0
  assert.equal(calculateBmi(160, 95).key, "obese3"); // 37.1
  assert.equal(calculateBmi(170, 53).key, "underweight"); // 18.3
});

test("calculateBmi: 분류는 반올림 전 실제 값으로 결정 (경계 근처)", () => {
  // 170cm, 66.35kg: 실제 BMI 22.9585 -> 1자리 반올림은 23.0이지만 실제로는 23 미만이므로 '정상'
  const near = calculateBmi(170, 66.35);
  assert.equal(near.key, "normal");
  assert.equal(near.bmi, 22.95); // 반올림이 아니라 버림으로 둘째 자리까지 표시
  assert.equal(near.bmiDigits, 2);
  const nearTwo = calculateBmi(100, 22.95);
  assert.equal(nearTwo.key, "normal");
  assert.equal(nearTwo.bmi, 22.95);
  const almost = calculateBmi(100, 22.996);
  assert.equal(almost.key, "normal");
  assert.equal(almost.bmi, 22.99);
  assert.equal(almost.bmiDigits, 2);
  // 정확히 23이면 비만 전 단계
  const exact = calculateBmi(100, 23);
  assert.equal(exact.key, "preobese");
  assert.equal(exact.bmi, 23);
  assert.equal(exact.bmiDigits, 1);
  // 18.5 바로 아래
  const low = calculateBmi(200, 73.99);
  assert.equal(low.key, "underweight");
  assert.equal(low.bmiDigits, 2);
  assert.equal(low.bmi, 18.49);
});

test("calculateBmi: 보이는 숫자와 분류가 항상 일치 (키 100~250cm x 몸무게 20~300kg 격자)", () => {
  // 독립 기준: 몸무게를 0.1kg 단위 정수(w10)로 놓고 정수끼리 비교한다.
  // BMI = w10 x 1000 / h^2, BMI < t (t는 10배한 정수 기준값) <=> w10 x 10000 < t10 x h^2
  const cutoffs = [[185, "underweight"], [230, "normal"], [250, "preobese"], [300, "obese1"], [350, "obese2"]];
  const expectedKey = (h, w10) => {
    for (const [t10, key] of cutoffs) if (w10 * 10000 < t10 * h * h) return key;
    return "obese3";
  };
  const limits = { underweight: 18.5, normal: 23, preobese: 25, obese1: 30, obese2: 35 };
  for (let h = 100; h <= 250; h += 3) {
    for (let w10 = 200; w10 <= 3000; w10 += 1) {
      const r = calculateBmi(h, w10 / 10);
      assert.equal(r.key, expectedKey(h, w10), `${h}cm ${w10 / 10}kg`);
      // 화면에 보이는 숫자도 같은 분류 구간 안에 있어야 함
      const upper = limits[r.key];
      if (upper !== undefined) assert.ok(r.bmi < upper, `${h}cm ${w10 / 10}kg shown ${r.bmi}`);
    }
  }
});

test("calculateBmi: 잘못된 입력", () => {
  assert.throws(() => calculateBmi(99, 60), RangeError);
  assert.throws(() => calculateBmi(251, 60), RangeError);
  assert.throws(() => calculateBmi(170, 19), RangeError);
  assert.throws(() => calculateBmi(170, 301), RangeError);
  assert.throws(() => calculateBmi(NaN, 60), TypeError);
  assert.throws(() => calculateBmi("170", 60), TypeError);
});

// ---- 평수 ----
test("평 ↔ ㎡ 환산 (1평 = 400/121 ㎡)", () => {
  assert.equal(roundHalfUp(sqmToPyeong(84), 2), 25.41);
  assert.equal(roundHalfUp(sqmToPyeong(59), 2), 17.85); // 17.8475
  assert.equal(roundHalfUp(sqmToPyeong(114), 2), 34.49); // 34.485
  assert.equal(roundHalfUp(sqmToPyeong(1), 4), 0.3025);
  assert.equal(roundHalfUp(pyeongToSqm(1), 4), 3.3058);
  assert.equal(roundHalfUp(pyeongToSqm(25), 2), 82.64);
  assert.equal(roundHalfUp(pyeongToSqm(33), 2), 109.09);
  assert.equal(sqmToPyeong(0), 0);
  assert.equal(pyeongToSqm(121), 400);
});

test("평 ↔ ㎡ 왕복 환산이 원래 값으로 돌아옴", () => {
  for (const value of [1, 12.5, 59, 84.97, 250.3]) {
    assert.equal(roundHalfUp(pyeongToSqm(sqmToPyeong(value)), 6), value);
  }
});

test("평 ↔ ㎡ 잘못된 입력", () => {
  assert.throws(() => sqmToPyeong(-1), RangeError);
  assert.throws(() => sqmToPyeong(1e10), RangeError);
  assert.throws(() => pyeongToSqm(NaN), TypeError);
  assert.throws(() => pyeongToSqm("3"), TypeError);
});

test("GPA는 객체 기본 속성 이름을 성적이나 만점 기준으로 받아들이지 않는다", () => {
  for (const bad of ["toString", "constructor", "__proto__", "hasOwnProperty", "Z", ""]) {
    assert.throws(() => calculateGpa([{ credits: 3, grade: bad }], "4.5"), RangeError, `grade ${bad}`);
    assert.throws(() => gradePoint("4.5", bad), RangeError, `gradePoint ${bad}`);
  }
  for (const badScale of ["toString", "constructor", "__proto__", "5.0"]) {
    assert.throws(() => calculateGpa([{ credits: 3, grade: "A+" }], badScale), RangeError, `scale ${badScale}`);
    assert.throws(() => gradePoint(badScale, "A+"), RangeError, `gradePoint scale ${badScale}`);
  }
  assert.equal(calculateGpa([{ credits: 3, grade: "A+" }], "4.5").gpaText, "4.50");
});
