/** Largest price (won) the calculator accepts. Matches the max of the page input. */
export const MAX_PRICE = 1_000_000_000_000;

// Discount rates are handled as integers in units of 0.01% so the result does
// not depend on binary floating-point rounding (e.g. 1 - 0.9 !== 0.1).
const RATE_SCALE = 100; // 100 units per 1%
const FULL_RATE = 100 * RATE_SCALE; // 100% expressed in units

/**
 * Calculate a discounted price in won.
 *
 * Rules:
 * - price must be a finite number in 0..MAX_PRICE; it is rounded to whole won first.
 * - rate must be a finite number in 0..100 with at most 2 decimal places.
 * - the final price is rounded to whole won, with exact halves rounded up
 *   (0.5원 -> 1원). Integer (BigInt) arithmetic is used, so there is no
 *   floating-point error at the .5 boundary.
 * - discountAmount = originalPrice - finalPrice, so the two always add up.
 */
export function calculateDiscount(price, rate) {
  if (typeof price !== "number" || typeof rate !== "number" ||
      !Number.isFinite(price) || !Number.isFinite(rate)) {
    throw new TypeError("가격과 할인율은 숫자여야 합니다.");
  }
  if (price < 0) throw new RangeError("가격은 0 이상이어야 합니다.");
  if (price > MAX_PRICE) {
    throw new RangeError("가격은 1조 원 이하로 입력해 주세요.");
  }
  if (rate < 0 || rate > 100) {
    throw new RangeError("할인율은 0~100 사이여야 합니다.");
  }

  const scaledRate = Math.round(rate * RATE_SCALE);
  if (Math.abs(rate * RATE_SCALE - scaledRate) > 1e-6) {
    throw new RangeError("할인율은 소수점 둘째 자리까지 입력할 수 있습니다.");
  }

  const originalPrice = Math.round(price) || 0; // "|| 0" normalizes -0
  const keep = BigInt(FULL_RATE - scaledRate);
  const denominator = BigInt(FULL_RATE);
  // round-half-up of originalPrice * keep / denominator (all values >= 0)
  const numerator = BigInt(originalPrice) * keep;
  const finalPrice = Number((2n * numerator + denominator) / (2n * denominator));

  return {
    originalPrice,
    discountRate: rate,
    discountAmount: originalPrice - finalPrice,
    finalPrice
  };
}
