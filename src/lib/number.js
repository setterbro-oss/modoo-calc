/**
 * Remove binary floating-point noise (0.1 + 0.2 -> 0.3) by keeping 15 significant digits.
 */
export function clean(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return value;
  return Number(value.toPrecision(15));
}

// Move the decimal point using the exponent notation, so no floating-point multiply is needed.
function shift(value, places) {
  const [mantissa, exponent = "0"] = String(value).split("e");
  return Number(`${mantissa}e${Number(exponent) + places}`);
}

/**
 * Round to `digits` decimal places. Exact halves round away from zero
 * (2.5 -> 3, -2.5 -> -3, 1.005 -> 1.01).
 */
export function roundHalfUp(value, digits = 0) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError("숫자가 아닌 값은 반올림할 수 없습니다.");
  }
  const absolute = Math.abs(clean(value));
  const rounded = shift(Math.round(shift(absolute, digits)), -digits);
  if (rounded === 0) return 0;
  return value < 0 ? -rounded : rounded;
}

const formatters = new Map();
function getFormatter(minDigits, maxDigits) {
  const key = `${minDigits}-${maxDigits}`;
  if (!formatters.has(key)) {
    formatters.set(
      key,
      new Intl.NumberFormat("ko-KR", {
        minimumFractionDigits: minDigits,
        maximumFractionDigits: maxDigits
      })
    );
  }
  return formatters.get(key);
}

/**
 * Format with thousands separators and at most `maxDigits` decimals (trailing zeros trimmed
 * unless `minDigits` asks for them).
 */
export function formatNumber(value, maxDigits = 4, minDigits = 0) {
  return getFormatter(minDigits, maxDigits).format(roundHalfUp(value, maxDigits));
}

/**
 * Human friendly number text: thousands separators and up to `maxDigits` decimals, but very small
 * values (|x| < 0.0001) switch to scientific notation so they never show up as "0".
 */
export function formatSmart(value, maxDigits = 6) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError("숫자가 아닌 값은 표시할 수 없습니다.");
  }
  if (value !== 0 && Math.abs(value) < 0.0001) {
    return Number(value.toPrecision(6)).toExponential().replace("e", " × 10^").replace("+", "");
  }
  return formatNumber(value, maxDigits);
}
