// Deposit and installment-savings interest. All money math is exact integer (BigInt) arithmetic,
// amounts below 1 won are cut off (rounded down), and the rate may have up to 2 decimals.

export const METHODS = ["simple", "monthly-compound"];
export const GENERAL_TAX_PERCENT = 15.4; // income tax 14% + local income tax 1.4%
const MAX_RESULT = 1_000_000_000_000_000n; // 1e15

function rateParts(ratePercent) {
  if (typeof ratePercent !== "number" || !Number.isFinite(ratePercent)) throw new TypeError("연이율을 숫자로 입력해 주세요.");
  if (ratePercent < 0 || ratePercent > 100) throw new RangeError("연이율은 0% 이상 100% 이하로 입력해 주세요.");
  const scaled = Math.round(ratePercent * 100);
  if (Math.abs(ratePercent * 100 - scaled) > 1e-6) throw new RangeError("연이율은 소수점 둘째 자리까지 입력할 수 있습니다.");
  return BigInt(scaled); // hundredths of a percent: 3.25% -> 325
}

function taxPermille(taxPercent) {
  if (typeof taxPercent !== "number" || !Number.isFinite(taxPercent)) throw new TypeError("세율을 숫자로 입력해 주세요.");
  if (taxPercent < 0 || taxPercent > 50) throw new RangeError("세율은 0% 이상 50% 이하로 입력해 주세요.");
  const scaled = Math.round(taxPercent * 10);
  if (Math.abs(taxPercent * 10 - scaled) > 1e-6) throw new RangeError("세율은 소수점 첫째 자리까지 입력할 수 있습니다.");
  return BigInt(scaled);
}

function wholeNumber(value, label, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${label}은(는) ${min.toLocaleString("ko-KR")} 이상 ${max.toLocaleString("ko-KR")} 이하의 정수로 입력해 주세요.`);
  }
  return BigInt(value);
}

function method(value) {
  if (!METHODS.includes(value)) throw new RangeError("이자 방식은 단리 또는 월복리 중에서 선택해 주세요.");
  return value;
}

function finish(principalTotal, interest, taxPercent) {
  if (interest > MAX_RESULT) throw new RangeError("결과가 너무 큽니다. 금액이나 기간을 줄여 주세요.");
  const tax = (interest * taxPermille(taxPercent)) / 1000n;
  const afterTax = interest - tax;
  return {
    principalTotal: Number(principalTotal),
    interestBeforeTax: Number(interest),
    tax: Number(tax),
    interestAfterTax: Number(afterTax),
    maturityBeforeTax: Number(principalTotal + interest),
    maturityAfterTax: Number(principalTotal + afterTax)
  };
}

/** Lump-sum deposit. simple: P*r*m/12. monthly-compound: P*(1+r/12)^m - P. */
export function depositInterest({ principal, annualRatePercent, months, method: how, taxPercent = GENERAL_TAX_PERCENT }) {
  const p = wholeNumber(principal, "예치 금액", 1, 100_000_000_000);
  const m = wholeNumber(months, "예치 기간(개월)", 1, 600);
  const s = rateParts(annualRatePercent);
  let interest;
  if (method(how) === "simple") {
    interest = (p * s * m) / (10000n * 12n);
  } else {
    const a = 120000n + s; // (1 + r/12) = a / 120000
    const d = 120000n;
    interest = (p * a ** m) / d ** m - p;
  }
  return finish(p, interest, taxPercent);
}

/**
 * Monthly installment savings, one payment at the start of each month.
 * simple: M*r/12*n(n+1)/2. monthly-compound: M*sum_{k=1..n}(1+r/12)^k.
 */
export function savingsInterest({ monthlyAmount, annualRatePercent, months, method: how, taxPercent = GENERAL_TAX_PERCENT }) {
  const amount = wholeNumber(monthlyAmount, "월 납입액", 1, 1_000_000_000);
  const n = wholeNumber(months, "납입 기간(개월)", 1, 600);
  const s = rateParts(annualRatePercent);
  const paid = amount * n;
  let interest;
  if (method(how) === "simple") {
    interest = (amount * s * n * (n + 1n)) / (2n * 10000n * 12n);
  } else if (s === 0n) {
    interest = 0n;
  } else {
    const a = 120000n + s;
    const d = 120000n;
    const maturity = (amount * a * (a ** n - d ** n)) / (d ** n * s);
    interest = maturity - paid;
  }
  return finish(paid, interest, taxPercent);
}
