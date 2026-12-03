import test from "node:test";
import assert from "node:assert/strict";
import { evaluate } from "../src/lib/expr.js";
import { convertUnit, UNIT_GROUPS } from "../src/lib/units.js";
import { depositInterest, savingsInterest } from "../src/lib/interest.js";
import { loanSchedule } from "../src/lib/loan.js";
import { parseNumberList, describe } from "../src/lib/stats.js";
import { parseClock, parseDuration, formatDuration, decimalHours, sumDurations, workedMinutes } from "../src/lib/time.js";
import { formatSmart } from "../src/lib/number.js";

// ---------- 일반 계산기 ----------
test("evaluate: 우선순위와 결합 방향", () => {
  assert.equal(evaluate("1 + 2 * 3"), 7);
  assert.equal(evaluate("(1 + 2) * 3"), 9);
  assert.equal(evaluate("10 - 4 - 3"), 3); // 왼쪽부터
  assert.equal(evaluate("100 / 10 / 5"), 2);
  assert.equal(evaluate("2 ^ 3 ^ 2"), 512); // 오른쪽부터
  assert.equal(evaluate("-2 ^ 2"), -4);
  assert.equal(evaluate("(-2) ^ 2"), 4);
  assert.equal(evaluate("2 ^ -1"), 0.5);
  assert.equal(evaluate("--3"), 3);
  assert.equal(evaluate("4 ^ 0.5"), 2);
});

test("evaluate: 부동소수점 오차 없이 계산", () => {
  assert.equal(evaluate("0.1 + 0.2"), 0.3);
  assert.equal(evaluate("0.1 * 3"), 0.3);
  assert.equal(evaluate("1.1 * 1.1"), 1.21);
  assert.equal(evaluate("19.99 * 3"), 59.97);
});

test("evaluate: 한국어 입력 기호와 쉼표", () => {
  assert.equal(evaluate("6 × 7"), 42);
  assert.equal(evaluate("84 ÷ 4"), 21);
  assert.equal(evaluate("10 − 3"), 7);
  assert.equal(evaluate("１２＋３"), 15);
  assert.equal(evaluate("1,000 + 2,500.5"), 3500.5);
  assert.equal(evaluate(".5 + 5."), 5.5);
});

test("evaluate: 계산할 수 없는 식은 이유와 함께 거부", () => {
  assert.throws(() => evaluate("1 / 0"), { name: "RangeError", message: /0으로/ });
  assert.throws(() => evaluate("0 ^ -1"), RangeError);
  assert.throws(() => evaluate("(-8) ^ (1/3)"), RangeError);
  assert.throws(() => evaluate("9 ^ 9 ^ 9"), RangeError);
  for (const bad of ["", "   ", "1 +", "* 2", "2 3", "(1 + 2", "1 + 2)", "1..2", "1.2.3", "abc", "2 + a", "1,00 + 2", "()", "2 ** 3", "1 2 + 3"]) {
    assert.throws(() => evaluate(bad), TypeError, `입력: "${bad}"`);
  }
  assert.throws(() => evaluate(5), TypeError);
  assert.throws(() => evaluate("1+".repeat(150) + "1"), RangeError);
  assert.throws(() => evaluate("(".repeat(60) + "1" + ")".repeat(60)), RangeError);
});

test("evaluate: 코드를 실행하지 않음 (eval 아님)", () => {
  assert.throws(() => evaluate("process.exit()"), TypeError);
  assert.throws(() => evaluate("alert(1)"), TypeError);
  assert.throws(() => evaluate("1; 2"), TypeError);
});

// ---------- 단위 변환 ----------
test("convertUnit: 정의로 정해진 환산값", () => {
  assert.equal(convertUnit("length", 1, "in", "cm"), 2.54);
  assert.equal(convertUnit("length", 1, "mi", "km"), 1.609344);
  assert.equal(convertUnit("length", 100, "cm", "m"), 1);
  assert.equal(convertUnit("length", 1, "ft", "in"), 12);
  assert.equal(convertUnit("length", 1, "yd", "ft"), 3);
  assert.equal(convertUnit("weight", 1, "lb", "g"), 453.59237);
  assert.equal(convertUnit("weight", 1, "lb", "oz"), 16);
  assert.equal(convertUnit("weight", 1, "t", "kg"), 1000);
  assert.equal(convertUnit("volume", 1, "gal", "L"), 3.785411784);
  assert.equal(convertUnit("volume", 1, "gal", "floz"), 128);
  assert.equal(convertUnit("volume", 1, "L", "ml"), 1000);
  assert.equal(convertUnit("area", 1, "ha", "sqm"), 10000);
  assert.equal(convertUnit("area", 121, "pyeong", "sqm"), 400);
  assert.equal(convertUnit("area", 1, "acre", "sqm"), 4046.8564224);
  assert.equal(convertUnit("speed", 1, "mph", "ms"), 0.44704);
  assert.equal(convertUnit("speed", 36, "kmh", "ms"), 10);
});

test("convertUnit: 온도", () => {
  assert.equal(convertUnit("temperature", 100, "C", "F"), 212);
  assert.equal(convertUnit("temperature", 0, "C", "F"), 32);
  assert.equal(convertUnit("temperature", 32, "F", "C"), 0);
  assert.equal(convertUnit("temperature", -40, "C", "F"), -40);
  assert.equal(convertUnit("temperature", 0, "K", "C"), -273.15);
  assert.equal(convertUnit("temperature", 0, "C", "K"), 273.15);
  assert.equal(convertUnit("temperature", 98.6, "F", "C"), 37);
});

test("convertUnit: 같은 단위, 0, 음수, 왕복", () => {
  assert.equal(convertUnit("length", 5, "km", "km"), 5);
  assert.equal(convertUnit("weight", 0, "kg", "lb"), 0);
  assert.equal(convertUnit("length", -3, "m", "cm"), -300);
  for (const group of ["length", "weight", "volume", "area", "speed"]) {
    const keys = Object.keys(UNIT_GROUPS[group].units);
    for (const a of keys) for (const b of keys) {
      const there = convertUnit(group, 123.456, a, b);
      assert.ok(Math.abs(convertUnit(group, there, b, a) - 123.456) < 1e-9, `${group} ${a}<->${b}`);
    }
  }
});

test("convertUnit: 잘못된 입력", () => {
  assert.throws(() => convertUnit("temperature", -300, "C", "F"), { name: "RangeError", message: /절대영도/ });
  assert.throws(() => convertUnit("temperature", -1, "K", "C"), RangeError);
  assert.throws(() => convertUnit("length", 1, "m", "kg"), RangeError);
  assert.throws(() => convertUnit("mass", 1, "kg", "g"), RangeError);
  assert.throws(() => convertUnit("length", NaN, "m", "cm"), TypeError);
  assert.throws(() => convertUnit("length", "1", "m", "cm"), TypeError);
  assert.throws(() => convertUnit("length", 1e16, "m", "cm"), RangeError);
});

test("formatSmart: 아주 작은 값도 0으로 보이지 않음", () => {
  assert.equal(formatSmart(1234.5678912), "1,234.567891");
  assert.equal(formatSmart(0), "0");
  assert.match(formatSmart(convertUnit("length", 1, "mm", "mi")), /10\^-7$/);
});

// ---------- 예금·적금 ----------
test("depositInterest: 손으로 계산한 값", () => {
  const simple = depositInterest({ principal: 1000000, annualRatePercent: 3, months: 12, method: "simple" });
  assert.equal(simple.interestBeforeTax, 30000);
  assert.equal(simple.tax, 4620);
  assert.equal(simple.interestAfterTax, 25380);
  assert.equal(simple.maturityAfterTax, 1025380);
  const six = depositInterest({ principal: 10000000, annualRatePercent: 4, months: 6, method: "simple", taxPercent: 0 });
  assert.equal(six.interestBeforeTax, 200000);
  assert.equal(six.tax, 0);
  const compound = depositInterest({ principal: 1000000, annualRatePercent: 3, months: 12, method: "monthly-compound", taxPercent: 0 });
  assert.equal(compound.interestBeforeTax, 30415); // 1,000,000 x 1.0025^12 = 1,030,415.96...
});

test("savingsInterest: 손으로 계산한 값", () => {
  const simple = savingsInterest({ monthlyAmount: 100000, annualRatePercent: 3, months: 12, method: "simple" });
  assert.equal(simple.principalTotal, 1200000);
  assert.equal(simple.interestBeforeTax, 19500); // 100,000 x 0.0025 x 78
  const second = savingsInterest({ monthlyAmount: 300000, annualRatePercent: 4, months: 12, method: "simple", taxPercent: 0 });
  assert.equal(second.interestBeforeTax, 78000); // 300,000 x (0.04/12) x 78
  const six = savingsInterest({ monthlyAmount: 100000, annualRatePercent: 6, months: 12, method: "simple", taxPercent: 0 });
  assert.equal(six.interestBeforeTax, 39000);
});

test("이자: 금리 0%, 최소·최대 경계", () => {
  assert.equal(depositInterest({ principal: 1, annualRatePercent: 0, months: 1, method: "monthly-compound" }).interestBeforeTax, 0);
  assert.equal(savingsInterest({ monthlyAmount: 1, annualRatePercent: 0, months: 1, method: "monthly-compound" }).interestBeforeTax, 0);
  assert.equal(depositInterest({ principal: 1, annualRatePercent: 100, months: 12, method: "simple" }).interestBeforeTax, 1);
  assert.equal(depositInterest({ principal: 100, annualRatePercent: 1, months: 1, method: "simple" }).interestBeforeTax, 0); // 원 미만 버림
  assert.throws(() => depositInterest({ principal: 100_000_000_000, annualRatePercent: 100, months: 600, method: "monthly-compound" }), RangeError);
});

test("이자: 잘못된 입력", () => {
  const ok = { principal: 1000000, annualRatePercent: 3, months: 12, method: "simple" };
  assert.throws(() => depositInterest({ ...ok, principal: 0 }), RangeError);
  assert.throws(() => depositInterest({ ...ok, principal: 1000.5 }), RangeError);
  assert.throws(() => depositInterest({ ...ok, months: 0 }), RangeError);
  assert.throws(() => depositInterest({ ...ok, months: 601 }), RangeError);
  assert.throws(() => depositInterest({ ...ok, annualRatePercent: -1 }), RangeError);
  assert.throws(() => depositInterest({ ...ok, annualRatePercent: 3.255 }), RangeError);
  assert.throws(() => depositInterest({ ...ok, annualRatePercent: NaN }), TypeError);
  assert.throws(() => depositInterest({ ...ok, method: "daily" }), RangeError);
  assert.throws(() => depositInterest({ ...ok, taxPercent: 51 }), RangeError);
  assert.throws(() => depositInterest({ ...ok, taxPercent: 15.45 }), RangeError);
  assert.throws(() => savingsInterest({ monthlyAmount: 0, annualRatePercent: 3, months: 12, method: "simple" }), RangeError);
});

// ---------- 대출 ----------
test("loanSchedule: 원리금균등 1억·연 4%·12개월", () => {
  const r = loanSchedule({ principal: 100000000, annualRatePercent: 4, months: 12, method: "equal-payment" });
  assert.equal(Math.round(r.monthlyPayment), 8514990);
  assert.equal(Math.round(r.totalInterest), 2179885);
  assert.equal(r.rows.length, 12);
  assert.ok(Math.abs(r.rows[0].interest - 333333.3333333333) < 1e-6); // 1억 x 0.04/12
  assert.equal(r.rows.at(-1).balance, 0);
});

test("loanSchedule: 원금균등·만기일시를 손으로 계산한 값", () => {
  const equalPrincipal = loanSchedule({ principal: 12000000, annualRatePercent: 12, months: 12, method: "equal-principal" });
  assert.equal(equalPrincipal.firstPayment, 1000000 + 120000); // 원금 100만 + 1,200만 x 1%
  assert.equal(Math.round(equalPrincipal.totalInterest), 780000); // 1,200만 x 1% x 13/2
  const bullet = loanSchedule({ principal: 12000000, annualRatePercent: 12, months: 12, method: "bullet" });
  assert.equal(bullet.rows[0].payment, 120000);
  assert.equal(Math.round(bullet.rows.at(-1).payment), 12120000);
  assert.equal(Math.round(bullet.totalInterest), 1440000);
});

test("loanSchedule: 금리 0%와 1개월", () => {
  const zero = loanSchedule({ principal: 1200000, annualRatePercent: 0, months: 12, method: "equal-payment" });
  assert.equal(zero.monthlyPayment, 100000);
  assert.equal(zero.totalInterest, 0);
  const one = loanSchedule({ principal: 1000000, annualRatePercent: 12, months: 1, method: "equal-payment" });
  assert.equal(Math.round(one.firstPayment), 1010000);
});

test("loanSchedule: 상환표 불변식 (원금 합계 = 대출금, 잔액 단조 감소)", () => {
  for (const method of ["equal-payment", "equal-principal", "bullet"]) {
    for (const months of [1, 7, 36, 360]) {
      const r = loanSchedule({ principal: 123456789, annualRatePercent: 5.25, months, method });
      const principalSum = r.rows.reduce((sum, row) => sum + row.principal, 0);
      assert.ok(Math.abs(principalSum - 123456789) < 1e-4, `${method} ${months}`);
      for (let i = 1; i < r.rows.length; i += 1) assert.ok(r.rows[i].balance <= r.rows[i - 1].balance + 1e-6);
    }
  }
});

test("loanSchedule: 잘못된 입력", () => {
  const ok = { principal: 1000000, annualRatePercent: 4, months: 12, method: "equal-payment" };
  assert.throws(() => loanSchedule({ ...ok, principal: 0 }), RangeError);
  assert.throws(() => loanSchedule({ ...ok, principal: 1.5 }), RangeError);
  assert.throws(() => loanSchedule({ ...ok, months: 0 }), RangeError);
  assert.throws(() => loanSchedule({ ...ok, months: 601 }), RangeError);
  assert.throws(() => loanSchedule({ ...ok, annualRatePercent: 100.01 }), RangeError);
  assert.throws(() => loanSchedule({ ...ok, annualRatePercent: 4.005 }), RangeError);
  assert.throws(() => loanSchedule({ ...ok, annualRatePercent: NaN }), TypeError);
  assert.throws(() => loanSchedule({ ...ok, method: "free" }), RangeError);
});

// ---------- 통계 ----------
test("describe: 손으로 계산한 값", () => {
  const r = describe([2, 4, 4, 4, 5, 5, 7, 9]); // 고전적인 예: 평균 5, 모표준편차 2
  assert.equal(r.mean, 5);
  assert.equal(r.median, 4.5);
  assert.deepEqual(r.modes, [4]);
  assert.equal(r.populationStdDev, 2);
  assert.equal(r.sum, 40);
  assert.equal(r.range, 7);
  assert.ok(Math.abs(r.sampleStdDev - 2.138089935299395) < 1e-12);
});

test("describe: 한 개, 모두 같음, 소수, 최빈값 여러 개", () => {
  const one = describe([7]);
  assert.equal(one.mean, 7);
  assert.equal(one.sampleStdDev, null);
  assert.equal(one.populationStdDev, 0);
  assert.deepEqual(describe([1, 2, 3]).modes, []);
  assert.deepEqual(describe([1, 1, 2, 2, 3]).modes, [1, 2]);
  assert.equal(describe([0.1, 0.2, 0.3]).mean, 0.2);
  assert.equal(describe([-5, 5]).median, 0);
  assert.equal(describe([3, 1, 2]).median, 2);
});

test("parseNumberList: 구분자와 모호한 쉼표", () => {
  assert.deepEqual(parseNumberList("1 2 3"), [1, 2, 3]);
  assert.deepEqual(parseNumberList("1, 2, 3"), [1, 2, 3]);
  assert.deepEqual(parseNumberList("1\n2\n3.5"), [1, 2, 3.5]);
  assert.deepEqual(parseNumberList("１２ ３４"), [12, 34]);
  assert.deepEqual(parseNumberList("1;2;-3"), [1, 2, -3]);
  assert.throws(() => parseNumberList("1,234"), { name: "TypeError", message: /천 단위/ });
  assert.throws(() => parseNumberList("100,200,300"), TypeError);
  assert.throws(() => parseNumberList(""), TypeError);
  assert.throws(() => parseNumberList("1 a 3"), TypeError);
  assert.throws(() => parseNumberList("1e3"), TypeError);
  assert.throws(() => parseNumberList(Array(5001).fill("1").join(" ")), RangeError);
  assert.throws(() => parseNumberList("2000000000000"), RangeError);
  assert.throws(() => describe([]), RangeError);
});

// ---------- 시간 ----------
test("시간 형식 읽기와 쓰기", () => {
  assert.equal(parseClock("09:30"), 570);
  assert.equal(parseClock("0:00"), 0);
  assert.equal(parseClock("23:59"), 1439);
  assert.equal(parseDuration("1:30"), 90);
  assert.equal(parseDuration("100:05"), 6005);
  assert.equal(formatDuration(0), "0분");
  assert.equal(formatDuration(45), "45분");
  assert.equal(formatDuration(120), "2시간");
  assert.equal(formatDuration(150), "2시간 30분");
  assert.equal(decimalHours(450), 7.5);
  assert.equal(decimalHours(50), 0.83);
  assert.equal(decimalHours(0), 0);
});

test("시간 합산 손으로 계산한 값", () => {
  assert.deepEqual(sumDurations("1:30\n2:45\n0:50"), { minutes: 305, count: 3 });
  assert.equal(formatDuration(sumDurations("1:30 2:45 0:50").minutes), "5시간 5분");
  assert.equal(sumDurations("0:59\n0:01").minutes, 60);
  assert.equal(sumDurations("25:00\n30:00").minutes, 3300);
});

test("근무 시간: 일반, 자정 넘김, 휴게시간", () => {
  assert.deepEqual(workedMinutes("09:00", "18:00", 60), { spanMinutes: 540, workedMinutes: 480, overnight: false });
  assert.deepEqual(workedMinutes("22:00", "06:00", 30), { spanMinutes: 480, workedMinutes: 450, overnight: true });
  assert.deepEqual(workedMinutes("08:30", "08:30"), { spanMinutes: 0, workedMinutes: 0, overnight: false });
  assert.deepEqual(workedMinutes("23:59", "00:00"), { spanMinutes: 1, workedMinutes: 1, overnight: true });
});

test("시간: 잘못된 입력", () => {
  for (const bad of ["", "9", "9:5", "24:00", "12:60", "ab:cd", "1:2:3", "-1:00"]) {
    assert.throws(() => parseClock(bad), (e) => e instanceof TypeError || e instanceof RangeError, `clock "${bad}"`);
  }
  for (const bad of ["", "1.5", "1:7", "1:60", "x"]) {
    assert.throws(() => parseDuration(bad), (e) => e instanceof TypeError || e instanceof RangeError, `duration "${bad}"`);
  }
  assert.throws(() => workedMinutes("09:00", "10:00", 61), RangeError);
  assert.throws(() => workedMinutes("09:00", "10:00", -1), RangeError);
  assert.throws(() => workedMinutes("09:00", "10:00", 1.5), RangeError);
  assert.throws(() => sumDurations(""), TypeError);
  assert.throws(() => sumDurations("1:30 abc"), TypeError);
  assert.throws(() => formatDuration(-1), RangeError);
});
