import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loanSchedule } from "../src/lib/loan.js";

// tests/fixtures/loan-extreme.json: tools/generate-loan-extreme-fixtures.py (Python, 분수 계산).
// 연이율이 높고 기간이 긴 원리금균등에서 단순한 부동소수점 상환표가 정밀도를 잃는지 확인한다.
const cases = JSON.parse(readFileSync(new URL("./fixtures/loan-extreme.json", import.meta.url), "utf8"));

const close = (actual, expected, label, relative = 1e-9) => {
  const tolerance = relative * Math.max(1, Math.abs(expected));
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: actual ${actual} vs expected ${expected}`);
};

test("원리금균등 고금리·장기: 파이썬 분수 계산과 일치", () => {
  assert.ok(cases.length >= 150);
  for (const c of cases) {
    const label = `${c.principal} ${c.ratePercent}% ${c.months}개월`;
    const r = loanSchedule({ principal: c.principal, annualRatePercent: c.ratePercent, months: c.months, method: "equal-payment" });
    close(r.monthlyPayment, c.monthlyPayment, `${label} 월 상환액`);
    close(r.totalInterest, c.totalInterest, `${label} 총이자`);
    close(r.rows[0].interest, c.firstInterest, `${label} 첫 달 이자`);
    close(r.rows[c.midMonth - 1].interest, c.midInterest, `${label} 중간 이자`);
    close(r.rows[c.midMonth - 1].balance, c.midBalance, `${label} 중간 잔액`);
    close(r.rows.at(-1).interest, c.lastInterest, `${label} 마지막 달 이자`);
    assert.equal(r.rows.at(-1).balance, 0);
  }
});
