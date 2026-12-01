import test from "node:test";
import assert from "node:assert/strict";
import {
  makeDate, parseISODate, formatISODate, toEpochDays, fromEpochDays, diffDays, addDays, addMonths,
  weekdayName, formatKoreanDate, ddayInfo, describeDifference, anniversaryDate, calculateAge,
  isLeapYear, daysInMonth
} from "../src/lib/dates.js";

const d = (y, m, day) => makeDate(y, m, day);

test("윤년과 월별 일수", () => {
  assert.equal(isLeapYear(2000), true);
  assert.equal(isLeapYear(1900), false);
  assert.equal(isLeapYear(2024), true);
  assert.equal(isLeapYear(2026), false);
  assert.equal(daysInMonth(2024, 2), 29);
  assert.equal(daysInMonth(2026, 2), 28);
  assert.equal(daysInMonth(2026, 4), 30);
});

test("에포크 일수 변환은 JS Date(UTC)와 일치 (1900~2200 전 구간)", () => {
  for (let epoch = toEpochDays(d(1900, 1, 1)); epoch <= toEpochDays(d(2200, 12, 31)); epoch += 7) {
    const date = fromEpochDays(epoch);
    const utc = new Date(epoch * 86400000);
    assert.equal(date.year, utc.getUTCFullYear());
    assert.equal(date.month, utc.getUTCMonth() + 1);
    assert.equal(date.day, utc.getUTCDate());
    assert.equal(toEpochDays(date), epoch);
    assert.equal(weekdayName(date), "일월화수목금토"[utc.getUTCDay()]);
  }
});

test("parseISODate / 형식화", () => {
  assert.deepEqual(parseISODate("2026-11-30"), { year: 2026, month: 11, day: 30 });
  assert.equal(formatISODate(d(2026, 3, 5)), "2026-03-05");
  assert.equal(formatKoreanDate(d(2026, 4, 10)), "2026년 4월 10일 (금)");
  assert.throws(() => parseISODate(""), TypeError);
  assert.throws(() => parseISODate("2026/11/30"), TypeError);
  assert.throws(() => parseISODate("2026-02-30"), RangeError);
  assert.throws(() => parseISODate("2026-13-01"), RangeError);
  assert.throws(() => parseISODate("1800-01-01"), RangeError);
  assert.throws(() => parseISODate("2300-01-01"), RangeError);
});

test("addDays / diffDays / addMonths", () => {
  assert.deepEqual(addDays(d(2026, 1, 31), 1), d(2026, 2, 1));
  assert.deepEqual(addDays(d(2026, 3, 1), -1), d(2026, 2, 28));
  assert.deepEqual(addDays(d(2024, 3, 1), -1), d(2024, 2, 29));
  assert.equal(diffDays(d(2026, 1, 1), d(2026, 12, 25)), 358);
  assert.equal(diffDays(d(2026, 12, 25), d(2026, 1, 1)), -358);
  assert.deepEqual(addMonths(d(2026, 1, 31), 1), { year: 2026, month: 2, day: 28 });
  assert.deepEqual(addMonths(d(2024, 1, 31), 1), { year: 2024, month: 2, day: 29 });
  assert.deepEqual(addMonths(d(2026, 11, 15), 3), { year: 2027, month: 2, day: 15 });
});

test("D-Day 표기", () => {
  assert.deepEqual(ddayInfo(d(2026, 12, 25), d(2026, 12, 15)), { days: 10, label: "D-10" });
  assert.deepEqual(ddayInfo(d(2026, 12, 25), d(2026, 12, 25)), { days: 0, label: "D-Day" });
  assert.deepEqual(ddayInfo(d(2026, 12, 25), d(2026, 12, 28)), { days: -3, label: "D+3" });
});

test("날짜 차이: 일수·주·년월일", () => {
  const r = describeDifference(d(2026, 1, 1), d(2026, 12, 25));
  assert.equal(r.totalDays, 358);
  assert.equal(r.weeks, 51);
  assert.equal(r.restDays, 1);
  assert.deepEqual([r.years, r.months, r.days], [0, 11, 24]);
  assert.equal(r.swapped, false);
});

test("날짜 차이: 순서가 뒤집히면 자동 정렬", () => {
  const r = describeDifference(d(2026, 12, 25), d(2026, 1, 1));
  assert.equal(r.swapped, true);
  assert.equal(r.totalDays, 358);
});

test("날짜 차이: 시작일 포함", () => {
  assert.equal(describeDifference(d(2026, 1, 1), d(2026, 1, 1)).totalDays, 0);
  assert.equal(describeDifference(d(2026, 1, 1), d(2026, 1, 1), { inclusive: true }).totalDays, 1);
  assert.equal(describeDifference(d(2026, 1, 1), d(2026, 1, 10), { inclusive: true }).totalDays, 10);
});

test("날짜 차이: 월말 보정과 윤일", () => {
  const a = describeDifference(d(2026, 1, 31), d(2026, 3, 1));
  assert.deepEqual([a.years, a.months, a.days], [0, 1, 1]);
  const b = describeDifference(d(2020, 2, 29), d(2021, 2, 28));
  assert.equal(b.totalDays, 365);
  assert.deepEqual([b.years, b.months, b.days], [1, 0, 0]);
  const c = describeDifference(d(2000, 1, 1), d(2026, 11, 30));
  assert.deepEqual([c.years, c.months, c.days], [26, 10, 29]);
});

test("기념일: 첫날을 1일로 세는 방식과 0일로 세는 방식", () => {
  assert.deepEqual(anniversaryDate(d(2026, 1, 1), 100), d(2026, 4, 10));
  assert.deepEqual(anniversaryDate(d(2026, 1, 1), 100, { startIsDayOne: false }), d(2026, 4, 11));
  assert.deepEqual(anniversaryDate(d(2026, 1, 1), 1), d(2026, 1, 1));
  assert.deepEqual(anniversaryDate(d(2026, 1, 1), 365), d(2026, 12, 31));
  assert.deepEqual(anniversaryDate(d(2026, 1, 1), 1000), d(2028, 9, 26));
  assert.throws(() => anniversaryDate(d(2026, 1, 1), 0), RangeError);
  assert.throws(() => anniversaryDate(d(2026, 1, 1), 1.5), RangeError);
  assert.throws(() => anniversaryDate(d(2026, 1, 1), 40000), RangeError);
});

test("만 나이: 생일 전/당일/후", () => {
  const birth = d(1990, 5, 15);
  assert.equal(calculateAge(birth, d(2026, 5, 14)).manAge, 35);
  assert.equal(calculateAge(birth, d(2026, 5, 15)).manAge, 36);
  assert.equal(calculateAge(birth, d(2026, 5, 16)).manAge, 36);
  assert.equal(calculateAge(birth, d(2026, 12, 31)).manAge, 36);
  assert.equal(calculateAge(birth, d(2026, 1, 1)).manAge, 35);
});

test("만 나이: 연 나이와 세는 나이", () => {
  const r = calculateAge(d(1990, 5, 15), d(2026, 11, 30));
  assert.equal(r.manAge, 36);
  assert.equal(r.yearAge, 36);
  assert.equal(r.koreanAge, 37);
  assert.equal(r.nextAge, 37);
  assert.deepEqual(r.nextBirthday, d(2027, 5, 15));
  const independent = Math.round((Date.UTC(2027, 4, 15) - Date.UTC(2026, 10, 30)) / 86400000);
  assert.equal(r.daysToNextBirthday, independent);
  const lived = Math.round((Date.UTC(2026, 10, 30) - Date.UTC(1990, 4, 15)) / 86400000);
  assert.equal(r.daysLived, lived);
});

test("만 나이: 12월 31일생과 1월 1일생", () => {
  assert.equal(calculateAge(d(2000, 12, 31), d(2026, 12, 30)).manAge, 25);
  assert.equal(calculateAge(d(2000, 12, 31), d(2026, 12, 31)).manAge, 26);
  assert.equal(calculateAge(d(2000, 1, 1), d(2026, 1, 1)).manAge, 26);
  assert.equal(calculateAge(d(2000, 1, 1), d(2026, 1, 1)).yearAge, 26);
});

test("만 나이: 태어난 날은 0세, 같은 해 생일 전", () => {
  const r = calculateAge(d(2026, 3, 1), d(2026, 3, 1));
  assert.equal(r.manAge, 0);
  assert.equal(r.koreanAge, 1);
  assert.equal(r.daysLived, 0);
  assert.deepEqual(r.nextBirthday, d(2027, 3, 1));
});

test("만 나이: 2월 29일생은 평년에 3월 1일에 한 살 증가", () => {
  const birth = d(2000, 2, 29);
  assert.equal(calculateAge(birth, d(2026, 2, 28)).manAge, 25);
  assert.equal(calculateAge(birth, d(2026, 3, 1)).manAge, 26);
  assert.equal(calculateAge(birth, d(2028, 2, 28)).manAge, 27);
  assert.equal(calculateAge(birth, d(2028, 2, 29)).manAge, 28);
  assert.deepEqual(calculateAge(birth, d(2026, 6, 1)).nextBirthday, d(2027, 3, 1));
  assert.deepEqual(calculateAge(birth, d(2027, 6, 1)).nextBirthday, d(2028, 2, 29));
});

test("만 나이: 기준일이 생년월일보다 앞서면 거부", () => {
  assert.throws(() => calculateAge(d(2026, 5, 15), d(2026, 5, 14)), RangeError);
});
