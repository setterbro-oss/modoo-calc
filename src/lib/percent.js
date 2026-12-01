import { clean } from "./number.js";

const LIMIT = 1e15;

function check(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError("숫자를 입력해 주세요.");
  }
  if (Math.abs(value) > LIMIT) {
    throw new RangeError("너무 큰 값은 계산할 수 없습니다.");
  }
  return value;
}

/** base 의 rate% */
export function percentOf(rate, base) {
  return clean((check(base) * check(rate)) / 100);
}

/** part 는 whole 의 몇 %인가 (whole > 0) */
export function ratio(part, whole) {
  check(part);
  check(whole);
  if (whole <= 0) throw new RangeError("전체(기준) 값은 0보다 커야 합니다.");
  return clean((part / whole) * 100);
}

/** from -> to 증감률(%). from > 0 */
export function changeRate(from, to) {
  check(from);
  check(to);
  if (from <= 0) throw new RangeError("처음 값은 0보다 커야 합니다.");
  return clean(((to - from) / from) * 100);
}

/** base 를 rate% 만큼 늘리거나(increase) 줄인(decrease) 값 */
export function applyChange(base, rate, direction) {
  check(base);
  check(rate);
  if (direction !== "increase" && direction !== "decrease") {
    throw new TypeError("증가 또는 감소를 선택해 주세요.");
  }
  if (rate < 0) throw new RangeError("퍼센트는 0 이상으로 입력해 주세요.");
  if (direction === "decrease" && rate > 100) {
    throw new RangeError("감소율은 100%를 넘을 수 없습니다.");
  }
  const factor = direction === "increase" ? 1 + rate / 100 : 1 - rate / 100;
  return clean(base * factor);
}
