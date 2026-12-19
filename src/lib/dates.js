export const MIN_YEAR = 1900;
export const MAX_YEAR = 2200;

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** Day counts shown in the anniversary table. */
export const ANNIVERSARY_MILESTONES = [100, 200, 300, 365, 500, 1000];

export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year, month) {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

function isValidParts(year, month, day) {
  return (
    Number.isInteger(year) && Number.isInteger(month) && Number.isInteger(day) &&
    month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
  );
}

/** Create a validated calendar date {year, month, day}. */
export function makeDate(year, month, day) {
  if (!isValidParts(year, month, day)) throw new RangeError("존재하지 않는 날짜입니다.");
  if (year < MIN_YEAR || year > MAX_YEAR) {
    throw new RangeError(`${MIN_YEAR}년부터 ${MAX_YEAR}년 사이의 날짜만 계산할 수 있습니다.`);
  }
  return { year, month, day };
}

/** Parse "YYYY-MM-DD" (the value of <input type="date">). */
export function parseISODate(text) {
  const match = typeof text === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim()) : null;
  if (!match) throw new TypeError("날짜를 입력해 주세요.");
  return makeDate(Number(match[1]), Number(match[2]), Number(match[3]));
}

export function formatISODate({ year, month, day }) {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// Days since 1970-01-01 (proleptic Gregorian). No Date object, so no time zone effects.
export function toEpochDays({ year, month, day }) {
  const y = year - (month <= 2 ? 1 : 0);
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = (month + 9) % 12; // March = 0
  const doy = Math.floor((153 * mp + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function fromEpochDays(epochDays) {
  const z = epochDays + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return { year, month, day };
}

export function compareDates(a, b) {
  return toEpochDays(a) - toEpochDays(b);
}

/** Whole days from a to b (negative if b is earlier). */
export function diffDays(a, b) {
  return toEpochDays(b) - toEpochDays(a);
}

export function addDays(date, days) {
  if (!Number.isInteger(days)) throw new TypeError("일 수는 정수여야 합니다.");
  const result = fromEpochDays(toEpochDays(date) + days);
  return makeDate(result.year, result.month, result.day);
}

/** Add calendar months; a day that does not exist in the target month moves to its last day. */
export function addMonths(date, months) {
  const total = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  return { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
}

export function weekdayName(date) {
  const index = (((toEpochDays(date) + 4) % 7) + 7) % 7; // 1970-01-01 was a Thursday
  return WEEKDAYS[index];
}

export function formatKoreanDate(date) {
  return `${date.year}년 ${date.month}월 ${date.day}일 (${weekdayName(date)})`;
}

/**
 * D-Day label: "D-10" (10 days left), "D-Day", "D+3" (3 days passed).
 */
export function ddayInfo(target, today) {
  const days = diffDays(today, target);
  const label = days > 0 ? `D-${days}` : days === 0 ? "D-Day" : `D+${-days}`;
  return { days, label };
}

/**
 * Difference between two dates. The dates are put in order automatically.
 * With `inclusive`, both the first and the last day are counted (end + 1 day).
 */
export function describeDifference(a, b, { inclusive = false } = {}) {
  const swapped = compareDates(a, b) > 0;
  const from = swapped ? b : a;
  const to = swapped ? a : b;
  const end = inclusive ? addDays(to, 1) : to;
  const totalDays = diffDays(from, end);

  let months = (end.year - from.year) * 12 + (end.month - from.month);
  if (compareDates(addMonths(from, months), end) > 0) months -= 1;
  const days = diffDays(addMonths(from, months), end);

  return {
    from, to, swapped, inclusive, totalDays,
    weeks: Math.floor(totalDays / 7),
    restDays: totalDays % 7,
    years: Math.floor(months / 12),
    months: months % 12,
    days
  };
}

/**
 * Date of the n-th day counted from `start`. Korean "100일" counting treats the start
 * day as day 1 (startIsDayOne = true); otherwise the start day is day 0.
 */
export function anniversaryDate(start, n, { startIsDayOne = true } = {}) {
  if (!Number.isInteger(n) || n < 1 || n > 36500) {
    throw new RangeError("일 수는 1부터 36500 사이의 정수로 입력해 주세요.");
  }
  return addDays(start, startIsDayOne ? n - 1 : n);
}

/**
 * Age on `reference` for a person born on `birth`.
 * - manAge: completed years (만 나이)
 * - yearAge: reference year - birth year (연 나이)
 * - koreanAge: yearAge + 1 (세는 나이)
 * Born on Feb 29: in a common year the birthday is treated as Mar 1.
 */
export function calculateAge(birth, reference) {
  if (compareDates(reference, birth) < 0) {
    throw new RangeError("기준일은 생년월일과 같거나 그 이후여야 합니다.");
  }
  const birthdayIn = (year) =>
    birth.month === 2 && birth.day === 29 && !isLeapYear(year)
      ? { year, month: 3, day: 1 }
      : { year, month: birth.month, day: birth.day };

  const hadBirthday = compareDates(reference, birthdayIn(reference.year)) >= 0;
  const manAge = reference.year - birth.year - (hadBirthday ? 0 : 1);
  const yearAge = reference.year - birth.year;
  const nextBirthday = birthdayIn(hadBirthday ? reference.year + 1 : reference.year);

  return {
    manAge,
    yearAge,
    koreanAge: yearAge + 1,
    nextAge: manAge + 1,
    nextBirthday,
    daysToNextBirthday: diffDays(reference, nextBirthday),
    daysLived: diffDays(birth, reference)
  };
}
