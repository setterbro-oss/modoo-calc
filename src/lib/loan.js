// Loan repayment schedules from a plain monthly-interest model (annual rate / 12).
// Real lenders may count interest by actual days and round differently, so treat results as estimates.
import { roundHalfUp } from "./number.js";

export const LOAN_METHODS = ["equal-payment", "equal-principal", "bullet"];

function check({ principal, annualRatePercent, months, method }) {
  if (!Number.isInteger(principal) || principal < 1 || principal > 1_000_000_000_000) {
    throw new RangeError("대출 금액은 1원 이상 1조 원 이하의 정수로 입력해 주세요.");
  }
  if (typeof annualRatePercent !== "number" || !Number.isFinite(annualRatePercent)) throw new TypeError("연이율을 숫자로 입력해 주세요.");
  if (annualRatePercent < 0 || annualRatePercent > 100) throw new RangeError("연이율은 0% 이상 100% 이하로 입력해 주세요.");
  if (Math.abs(annualRatePercent * 100 - Math.round(annualRatePercent * 100)) > 1e-6) {
    throw new RangeError("연이율은 소수점 둘째 자리까지 입력할 수 있습니다.");
  }
  if (!Number.isInteger(months) || months < 1 || months > 600) throw new RangeError("대출 기간은 1개월 이상 600개월 이하의 정수로 입력해 주세요.");
  if (!LOAN_METHODS.includes(method)) throw new RangeError("상환 방식을 선택해 주세요.");
}

/**
 * Returns the schedule (unrounded numbers) and totals.
 * - equal-payment (원리금균등): same payment every month, payment = P*r / (1 - (1+r)^-n)
 * - equal-principal (원금균등): P/n principal every month plus interest on the remaining balance
 * - bullet (만기일시): interest only each month, whole principal at the end
 */
export function loanSchedule(input) {
  check(input);
  const { principal, annualRatePercent, months, method } = input;
  const r = annualRatePercent / 100 / 12;
  const rows = [];
  let balance = principal;

  // Equal-payment: payment = P*r / (1 - (1+r)^-n). expm1/log1p keep this accurate for tiny r and long terms.
  // The principal repaid in month k is principal1 * (1+r)^(k-1), computed directly. Taking
  // "payment - interest" instead loses all precision when the first principal part is far smaller
  // than the interest (high rate, long term).
  const growthMinusOne = r === 0 ? 0 : Math.expm1(months * Math.log1p(r));
  const payment = method === "equal-payment"
    ? (r === 0 ? principal / months : (principal * r * (growthMinusOne + 1)) / growthMinusOne)
    : null;
  const firstPrincipal = method === "equal-payment" && r !== 0 ? (principal * r) / growthMinusOne : null;

  for (let month = 1; month <= months; month += 1) {
    const interest = balance * r;
    let principalPart;
    if (method === "equal-payment") principalPart = r === 0 ? payment : firstPrincipal * Math.exp((month - 1) * Math.log1p(r));
    else if (method === "equal-principal") principalPart = principal / months;
    else principalPart = month === months ? principal : 0;
    if (month === months) principalPart = balance; // absorb floating-point drift in the last month
    balance -= principalPart;
    rows.push({ month, payment: principalPart + interest, principal: principalPart, interest, balance: month === months ? 0 : balance });
  }

  const totalInterest = rows.reduce((sum, row) => sum + row.interest, 0);
  return {
    rows,
    monthlyPayment: method === "equal-payment" ? payment : null,
    firstPayment: rows[0].payment,
    lastPayment: rows[rows.length - 1].payment,
    totalInterest,
    totalPayment: principal + totalInterest
  };
}

/**
 * Runs all three repayment methods for the same loan so the page can show them side by side.
 * interestVsEqualPayment is the whole-won difference between the displayed (rounded) total interest
 * of a method and of equal-payment (negative = less interest). interestDifferenceAbs is its size.
 */
export function compareLoanMethods({ principal, annualRatePercent, months }) {
  const results = LOAN_METHODS.map((method) => ({
    method,
    ...loanSchedule({ principal, annualRatePercent, months, method })
  }));
  const baseline = roundHalfUp(results[0].totalInterest, 0);
  return results.map((result) => ({
    ...result,
    interestVsEqualPayment: roundHalfUp(result.totalInterest, 0) - baseline,
    interestDifferenceAbs: Math.abs(roundHalfUp(result.totalInterest, 0) - baseline)
  }));
}

/**
 * Monthly amounts for the comparison chart. For bullet repayment only the monthly interest is
 * charted: its last payment also contains the whole principal and would flatten the other lines.
 */
export function paymentSeries(comparison) {
  return comparison.map((result) => ({
    method: result.method,
    values: result.rows.map((row) => (result.method === "bullet" ? row.interest : row.payment))
  }));
}
