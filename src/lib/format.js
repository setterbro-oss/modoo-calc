const wonFormatter = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });

/**
 * Format a finite number as a Korean won string, e.g. 40000 -> "40,000원".
 */
export function formatWon(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError("금액은 유한한 숫자여야 합니다.");
  }
  // "+ 0" turns -0 into 0 so "-0원" is never displayed.
  return wonFormatter.format(value + 0) + "원";
}
