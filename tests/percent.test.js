import test from "node:test";
import assert from "node:assert/strict";
import { percentOf, ratio, changeRate, applyChange } from "../src/lib/percent.js";
import { formatNumber } from "../src/lib/number.js";

// Reference values are worked out by hand.
test("percentOf: A의 B%", () => {
  assert.equal(percentOf(15, 200), 30);
  assert.equal(percentOf(3.5, 1000), 35);
  assert.equal(percentOf(0, 500), 0);
  assert.equal(percentOf(100, 77), 77);
  assert.equal(percentOf(12.5, 8), 1);
});

test("ratio: 부분은 전체의 몇 %", () => {
  assert.equal(ratio(25, 200), 12.5);
  assert.equal(ratio(0, 10), 0);
  assert.equal(ratio(50, 50), 100);
  assert.equal(ratio(30, 20), 150);
  assert.equal(formatNumber(ratio(1, 3)), "33.3333");
});

test("changeRate: 증감률", () => {
  assert.equal(changeRate(80, 100), 25);
  assert.equal(changeRate(100, 80), -20);
  assert.equal(changeRate(50, 50), 0);
  assert.equal(formatNumber(changeRate(3, 1)), "-66.6667");
  assert.equal(formatNumber(changeRate(3, 4)), "33.3333"); // 금리 3% -> 4%
});

test("applyChange: 증가/감소 적용", () => {
  assert.equal(applyChange(1000, 10, "increase"), 1100);
  assert.equal(applyChange(1000, 10, "decrease"), 900);
  assert.equal(applyChange(19.99, 7.5, "increase"), 21.48925);
  assert.equal(applyChange(100, 100, "decrease"), 0);
  // 20% 올린 뒤 20% 내리면 원래 값이 아님
  assert.equal(applyChange(applyChange(100, 20, "increase"), 20, "decrease"), 96);
});

test("잘못된 입력은 거부", () => {
  assert.throws(() => percentOf(NaN, 100), TypeError);
  assert.throws(() => percentOf("5", 100), TypeError);
  assert.throws(() => percentOf(1, 1e16), RangeError);
  assert.throws(() => ratio(5, 0), RangeError);
  assert.throws(() => ratio(5, -1), RangeError);
  assert.throws(() => changeRate(0, 5), RangeError);
  assert.throws(() => changeRate(-2, 5), RangeError);
  assert.throws(() => applyChange(100, -1, "increase"), RangeError);
  assert.throws(() => applyChange(100, 101, "decrease"), RangeError);
  assert.throws(() => applyChange(100, 10, "up"), TypeError);
});
