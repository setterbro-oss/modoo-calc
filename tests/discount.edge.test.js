import test from "node:test";
import assert from "node:assert/strict";
import { calculateDiscount, MAX_PRICE } from "../src/lib/discount.js";
import { formatWon } from "../src/lib/format.js";

// Reference values below were worked out by hand (exact decimal arithmetic),
// not by calling calculateDiscount.
const referenceCases = [
  // [price, rate, finalPrice, discountAmount, note]
  [50000, 20, 40000, 10000, "일반 입력"],
  [19900, 15, 16915, 2985, "정확히 나누어떨어짐"],
  [1000, 33.3, 667, 333, "소수 할인율"],
  [12345, 12.5, 10802, 1543, "10801.875 -> 올림"],
  [5, 90, 1, 4, "0.5 경계: 올림(부동소수점 오차 회귀 방지)"],
  [15, 90, 2, 13, "1.5 경계"],
  [45, 30, 32, 13, "31.5 경계"],
  [20, 67.5, 7, 13, "6.5 경계"],
  [1, 50, 1, 0, "0.5원은 올림"],
  [1, 49.99, 1, 0, "0.5001 -> 1"],
  [1, 50.01, 0, 1, "0.4999 -> 0"],
  [0, 50, 0, 0, "가격 0"],
  [MAX_PRICE, 0.01, 999_900_000_000, 100_000_000, "최대 가격"]
];

for (const [price, rate, finalPrice, discountAmount, note] of referenceCases) {
  test(`기준값: ${price}원 ${rate}% (${note})`, () => {
    const result = calculateDiscount(price, rate);
    assert.equal(result.finalPrice, finalPrice);
    assert.equal(result.discountAmount, discountAmount);
    assert.equal(result.originalPrice, price);
  });
}

test("가격은 원 단위로 먼저 반올림", () => {
  assert.equal(calculateDiscount(100.4, 0).originalPrice, 100);
  assert.equal(calculateDiscount(100.5, 0).originalPrice, 101);
});

test("-0은 0으로 정규화", () => {
  const result = calculateDiscount(-0, 10);
  assert.ok(Object.is(result.originalPrice, 0));
  assert.ok(Object.is(result.finalPrice, 0));
  assert.ok(Object.is(result.discountAmount, 0));
});

test("격자 검증: 0.1% 단위 전체 조합이 정수 계산 기준값과 일치", () => {
  // Independent reference: tenths of a percent as integers, plain Number math.
  // price * (1000 - tenths) stays far below 2^53 here, so it is exact.
  for (let price = 0; price <= 300; price++) {
    for (let tenths = 0; tenths <= 1000; tenths++) {
      const expected = Math.floor((price * (1000 - tenths) * 2 + 1000) / 2000);
      const result = calculateDiscount(price, tenths / 10);
      assert.equal(result.finalPrice, expected, `${price}원 ${tenths / 10}%`);
      assert.equal(result.discountAmount + result.finalPrice, result.originalPrice);
      assert.ok(result.finalPrice >= 0 && result.finalPrice <= result.originalPrice);
    }
  }
});

test("잘못된 입력은 거부", () => {
  assert.throws(() => calculateDiscount(Infinity, 10), TypeError);
  assert.throws(() => calculateDiscount(100, -Infinity), TypeError);
  assert.throws(() => calculateDiscount("5000", 10), TypeError);
  assert.throws(() => calculateDiscount(5000, "10"), TypeError);
  assert.throws(() => calculateDiscount(undefined, 10), TypeError);
  assert.throws(() => calculateDiscount(100, -0.01), RangeError);
  assert.throws(() => calculateDiscount(100, 100.01), RangeError);
  assert.throws(() => calculateDiscount(MAX_PRICE + 1, 10), RangeError);
});

test("소수점 셋째 자리 이상의 할인율은 조용히 계산하지 않고 거부", () => {
  assert.throws(() => calculateDiscount(1000, 12.345), RangeError);
  assert.throws(() => calculateDiscount(1000, 0.001), RangeError);
});

test("formatWon: 천 단위 구분과 원 표기", () => {
  assert.equal(formatWon(0), "0원");
  assert.equal(formatWon(40000), "40,000원");
  assert.equal(formatWon(1234567), "1,234,567원");
  assert.equal(formatWon(MAX_PRICE), "1,000,000,000,000원");
  assert.equal(formatWon(-0), "0원");
});

test("formatWon: 숫자가 아니면 거부", () => {
  assert.throws(() => formatWon(NaN), TypeError);
  assert.throws(() => formatWon("1000"), TypeError);
});
