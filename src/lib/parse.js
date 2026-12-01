const PLAIN_NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)$/;
const GROUPED_NUMBER = /^[+-]?\d{1,3}(,\d{3})+(\.\d*)?$/;

/**
 * Parse a number typed by a person: accepts thousands separators ("1,000,000"),
 * full-width digits ("１２３"), and surrounding spaces. Anything else is rejected
 * instead of being guessed (no exponents, hex, "1.000,5", misplaced commas).
 */
export function parseNumberInput(text) {
  if (typeof text !== "string") throw new TypeError("숫자를 입력해 주세요.");
  const normalized = text.normalize("NFKC").replace(/\s/g, "");
  if (normalized === "") throw new TypeError("값을 입력해 주세요.");

  let plain = normalized;
  if (normalized.includes(",")) {
    if (!GROUPED_NUMBER.test(normalized)) {
      throw new TypeError("쉼표 위치가 올바르지 않습니다. 예: 1,000,000");
    }
    plain = normalized.replace(/,/g, "");
  }
  if (!PLAIN_NUMBER.test(plain)) throw new TypeError("숫자 형식이 올바르지 않습니다.");

  const value = Number(plain);
  if (!Number.isFinite(value)) throw new TypeError("숫자 형식이 올바르지 않습니다.");
  return value === 0 ? 0 : value; // normalize -0
}
