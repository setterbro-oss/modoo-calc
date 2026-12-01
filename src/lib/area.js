import { clean } from "./number.js";

// 1 pyeong = 400 / 121 square meters (about 3.3058).
function check(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError("숫자를 입력해 주세요.");
  if (value < 0 || value > 1e9) throw new RangeError("면적은 0 이상 10억 이하로 입력해 주세요.");
  return value;
}

export function sqmToPyeong(sqm) {
  return clean((check(sqm) * 121) / 400);
}

export function pyeongToSqm(pyeong) {
  return clean((check(pyeong) * 400) / 121);
}
