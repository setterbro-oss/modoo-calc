// Geometry for a simple multi-line chart. Pure functions: the page only draws what is returned here.

const trim = (value) => String(Number(value.toFixed(2)));

/** Short axis label in Korean money units: 0, 850만, 1.2억. */
export function axisLabel(value) {
  if (value === 0) return "0";
  if (value >= 1e8) return `${trim(value / 1e8)}억`;
  if (value >= 1e4) return `${trim(value / 1e4)}만`;
  return trim(value);
}

/** Smallest "nice" step (1, 2, 2.5, 5 x 10^k) such that `steps` steps reach at least `maxValue`. */
export function niceStep(maxValue, steps = 4) {
  const raw = maxValue / steps;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  for (const factor of [1, 2, 2.5, 5, 10]) {
    if (factor * magnitude >= raw) return factor * magnitude;
  }
  return 10 * magnitude;
}

/**
 * series: [{ key, values: number[] }] with the same length n >= 2 and values >= 0.
 * Returns pixel coordinates inside a width x height box.
 */
export function chartGeometry(series, { width = 600, height = 260, left = 60, right = 16, top = 16, bottom = 36 } = {}) {
  const n = series[0]?.values.length ?? 0;
  if (n < 2 || series.some((s) => s.values.length !== n)) throw new RangeError("그래프는 2개월 이상, 같은 길이의 값이 필요합니다.");
  const highest = Math.max(...series.flatMap((s) => s.values));
  if (!(highest > 0)) throw new RangeError("그래프에 표시할 값이 없습니다.");
  const steps = 4;
  const step = niceStep(highest, steps);
  const max = step * steps;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const x = (index) => left + (plotWidth * index) / (n - 1);
  const y = (value) => top + plotHeight * (1 - value / max);
  const fixed = (value) => value.toFixed(1);

  const yTicks = Array.from({ length: steps + 1 }, (_, i) => ({ value: step * i, y: Number(fixed(y(step * i))) }));
  const months = [...new Set([1, Math.round(n / 2), n])];
  const xTicks = months.map((month) => ({ month, x: Number(fixed(x(month - 1))) }));
  const lines = series.map((s) => ({
    key: s.key ?? s.method,
    points: s.values.map((value, i) => `${fixed(x(i))},${fixed(y(value))}`).join(" ")
  }));
  return { width, height, left, right, top, bottom, max, yTicks, xTicks, lines };
}
