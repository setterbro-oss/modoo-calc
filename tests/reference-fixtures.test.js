import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluate } from "../src/lib/expr.js";
import { convertUnit } from "../src/lib/units.js";
import { depositInterest, savingsInterest } from "../src/lib/interest.js";
import { loanSchedule } from "../src/lib/loan.js";
import { parseNumberList, describe } from "../src/lib/stats.js";
import { sumDurations, workedMinutes, formatDuration } from "../src/lib/time.js";

// tests/fixtures/reference.json is produced by tools/generate-reference-fixtures.py, an
// independent Python implementation using exact Fraction/Decimal arithmetic.
const ref = JSON.parse(readFileSync(new URL("./fixtures/reference.json", import.meta.url), "utf8"));

const close = (actual, expected, relative = 1e-9) => {
  const tolerance = relative * Math.max(1, Math.abs(expected));
  assert.ok(Math.abs(actual - expected) <= tolerance, `actual ${actual} vs expected ${expected}`);
};

test("기준값 파일에 충분한 사례가 있음", () => {
  assert.ok(ref.expr.length >= 300 && ref.units.length >= 150 && ref.interest.length >= 100);
  assert.ok(ref.loan.length >= 50 && ref.stats.length >= 50 && ref.timeSums.length >= 50 && ref.shifts.length >= 100);
});

test("일반 계산기: 파이썬이 계산한 400개 식과 일치", () => {
  for (const { expr, value } of ref.expr) {
    close(evaluate(expr), value, 1e-9);
  }
});

test("단위 변환: 파이썬(분수 계산) 결과와 일치", () => {
  for (const c of ref.units) {
    close(convertUnit(c.group, c.value, c.from, c.to), c.expected, 1e-12);
  }
});

test("예금·적금 이자: 반복 계산(분수) 결과와 정확히 일치 (원 단위)", () => {
  for (const c of ref.interest) {
    const input = { annualRatePercent: c.ratePercent, months: c.months, method: c.method, taxPercent: c.taxPercent };
    const result = c.kind === "deposit"
      ? depositInterest({ ...input, principal: c.amount })
      : savingsInterest({ ...input, monthlyAmount: c.amount });
    assert.equal(result.principalTotal, c.paid, JSON.stringify(c));
    assert.equal(result.interestBeforeTax, c.interest, JSON.stringify(c));
    assert.equal(result.tax, c.tax, JSON.stringify(c));
    assert.equal(result.interestAfterTax, c.interest - c.tax);
    assert.equal(result.maturityAfterTax, c.paid + c.interest - c.tax);
  }
});

test("대출 상환: 파이썬(이분법으로 푼 월 상환액) 결과와 일치", () => {
  for (const c of ref.loan) {
    const result = loanSchedule({ principal: c.principal, annualRatePercent: c.ratePercent, months: c.months, method: c.method });
    close(result.totalInterest, c.totalInterest, 1e-8);
    close(result.firstPayment, c.firstPayment, 1e-8);
    close(result.lastPayment, c.lastPayment, 1e-8);
    close(result.totalPayment, c.principal + c.totalInterest, 1e-8);
    assert.equal(result.rows.length, c.months);
    assert.equal(result.rows.at(-1).balance, 0);
  }
});

test("통계: 정확한 분수 계산 결과와 일치", () => {
  for (const c of ref.stats) {
    const r = describe(c.values);
    assert.equal(r.count, c.count);
    close(r.sum, c.sum, 1e-9);
    close(r.mean, c.mean, 1e-9);
    close(r.median, c.median, 1e-9);
    assert.deepEqual(r.modes, c.modes);
    assert.equal(r.min, c.min);
    assert.equal(r.max, c.max);
    close(r.range, c.range, 1e-9);
    close(r.populationStdDev, c.populationStdDev, 1e-9);
    if (c.sampleStdDev === null) assert.equal(r.sampleStdDev, null);
    else close(r.sampleStdDev, c.sampleStdDev, 1e-9);
  }
});

test("시간 합산: 반복 계산 결과와 일치", () => {
  for (const c of ref.timeSums) {
    const r = sumDurations(c.inputs.join("\n"));
    assert.equal(r.minutes, c.totalMinutes);
    assert.equal(r.count, c.inputs.length);
    assert.match(formatDuration(r.minutes), /^(\d+시간)?( )?(\d+분)?$|^0분$/);
  }
});

test("근무 시간: 1분씩 시계를 돌려 센 결과와 일치 (자정 넘김 포함)", () => {
  for (const c of ref.shifts) {
    const r = workedMinutes(c.start, c.end, c.break);
    assert.equal(r.spanMinutes, c.span, JSON.stringify(c));
    assert.equal(r.workedMinutes, c.worked, JSON.stringify(c));
    assert.equal(r.overnight, c.overnight);
  }
});

test("통계 목록 파싱도 기준값과 같은 숫자를 읽음", () => {
  const sample = ref.stats.find((c) => c.values.every((v) => Number.isInteger(v)) && c.values.length > 3);
  assert.deepEqual(parseNumberList(sample.values.join(" ")), sample.values);
});
