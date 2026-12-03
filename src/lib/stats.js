import { clean } from "./number.js";
import { parseNumberInput } from "./parse.js";

export const MAX_COUNT = 5000;

/**
 * Parse numbers separated by spaces, line breaks, commas or semicolons.
 * Thousands separators are not supported here because a comma is a list separator;
 * text such as "1,234" is rejected instead of being read as two numbers.
 */
export function parseNumberList(text) {
  if (typeof text !== "string") throw new TypeError("숫자를 입력해 주세요.");
  const normalized = text.normalize("NFKC");
  if (/\d,\d{3}(?!\d)/.test(normalized)) {
    throw new TypeError("쉼표가 천 단위 구분인지 목록 구분인지 알 수 없습니다. 숫자 사이는 공백이나 줄바꿈으로 나눠 주세요.");
  }
  const tokens = normalized.split(/[\s,;]+/).filter(Boolean);
  if (tokens.length === 0) throw new TypeError("숫자를 한 개 이상 입력해 주세요.");
  if (tokens.length > MAX_COUNT) throw new RangeError("숫자는 5,000개까지 입력할 수 있습니다.");
  return tokens.map((token) => {
    const value = parseNumberInput(token);
    if (Math.abs(value) > 1e12) throw new RangeError("각 숫자는 절댓값 1조 이하로 입력해 주세요.");
    return value;
  });
}

/** Descriptive statistics. Mode is empty when every value is different. */
export function describe(values) {
  if (!Array.isArray(values) || values.length === 0) throw new RangeError("숫자를 한 개 이상 입력해 주세요.");
  const n = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const sum = clean(values.reduce((total, value) => total + value, 0));
  const mean = clean(sum / n);
  const middle = Math.floor(n / 2);
  const median = n % 2 === 1 ? sorted[middle] : clean((sorted[middle - 1] + sorted[middle]) / 2);

  const counts = new Map();
  for (const value of sorted) counts.set(value, (counts.get(value) ?? 0) + 1);
  const topCount = Math.max(...counts.values());
  const modes = topCount > 1 ? [...counts].filter(([, count]) => count === topCount).map(([value]) => value) : [];

  const squares = values.reduce((total, value) => total + (value - mean) ** 2, 0);
  return {
    count: n,
    sum,
    mean,
    median,
    modes,
    modeCount: topCount > 1 ? topCount : 0,
    min: sorted[0],
    max: sorted[n - 1],
    range: clean(sorted[n - 1] - sorted[0]),
    populationStdDev: clean(Math.sqrt(squares / n)),
    sampleStdDev: n >= 2 ? clean(Math.sqrt(squares / (n - 1))) : null
  };
}
