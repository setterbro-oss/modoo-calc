import test from "node:test";
import assert from "node:assert/strict";
import { clean, roundHalfUp, formatNumber } from "../src/lib/number.js";
import { parseNumberInput } from "../src/lib/parse.js";

test("clean: 부동소수점 잡음 제거", () => {
  assert.equal(clean(0.1 + 0.2), 0.3);
  assert.equal(clean(1.1 * 3), 3.3);
});

test("roundHalfUp: 정확히 절반이면 0에서 먼 쪽으로", () => {
  assert.equal(roundHalfUp(1.005, 2), 1.01);
  assert.equal(roundHalfUp(2.675, 2), 2.68);
  assert.equal(roundHalfUp(34.485, 2), 34.49);
  assert.equal(roundHalfUp(2.5, 0), 3);
  assert.equal(roundHalfUp(-2.5, 0), -3);
  assert.equal(roundHalfUp(-66.66666667, 4), -66.6667);
  assert.equal(roundHalfUp(0.4, 0), 0);
  assert.ok(Object.is(roundHalfUp(-0.4, 0), 0));
  assert.equal(roundHalfUp(1234, -2), 1200);
});

test("roundHalfUp: 숫자가 아니면 거부", () => {
  assert.throws(() => roundHalfUp(NaN), TypeError);
  assert.throws(() => roundHalfUp("1"), TypeError);
});

test("formatNumber: 천 단위 구분, 소수 자릿수 제한", () => {
  assert.equal(formatNumber(1234.5678), "1,234.5678");
  assert.equal(formatNumber(1 / 3), "0.3333");
  assert.equal(formatNumber(2), "2");
  assert.equal(formatNumber(-66.66666667), "-66.6667");
  assert.equal(formatNumber(1234567.891, 2), "1,234,567.89");
  assert.equal(formatNumber(5, 2, 2), "5.00");
});

test("parseNumberInput: 허용하는 입력", () => {
  assert.equal(parseNumberInput("1000000"), 1000000);
  assert.equal(parseNumberInput("1,000,000"), 1000000);
  assert.equal(parseNumberInput("１２３４"), 1234);
  assert.equal(parseNumberInput("  50 000 "), 50000);
  assert.equal(parseNumberInput("1,234.5"), 1234.5);
  assert.equal(parseNumberInput(".5"), 0.5);
  assert.equal(parseNumberInput("5."), 5);
  assert.equal(parseNumberInput("-3"), -3);
  assert.equal(parseNumberInput("+7"), 7);
  assert.ok(Object.is(parseNumberInput("-0"), 0));
});

test("parseNumberInput: 추측하지 않고 거부하는 입력", () => {
  for (const bad of ["", "   ", "abc", "1e3", "0x10", "--5", "12.5.3", "1,00,0", "1.000,5", ",100", "1,0000", "Infinity", "NaN", "5원"]) {
    assert.throws(() => parseNumberInput(bad), TypeError, `입력: "${bad}"`);
  }
  assert.throws(() => parseNumberInput(5), TypeError);
  assert.throws(() => parseNumberInput(null), TypeError);
});
