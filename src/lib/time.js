import { clean, roundHalfUp } from "./number.js";

/** "09:30" -> minutes since midnight (0..1439). */
export function parseClock(text) {
  const match = typeof text === "string" ? /^(\d{1,2}):(\d{2})$/.exec(text.trim()) : null;
  if (!match) throw new TypeError("시각은 09:30처럼 시:분 형식으로 입력해 주세요.");
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) throw new RangeError("시각은 00:00부터 23:59 사이여야 합니다.");
  return hours * 60 + minutes;
}

/** "12:45" -> 765 minutes. Hours may exceed 24; minutes must be 00..59. */
export function parseDuration(text) {
  const match = typeof text === "string" ? /^(\d{1,5}):(\d{2})$/.exec(text.trim()) : null;
  if (!match) throw new TypeError("시간은 1:30처럼 시:분 형식으로 입력해 주세요.");
  const minutes = Number(match[2]);
  if (minutes > 59) throw new RangeError("분은 00부터 59 사이여야 합니다.");
  return Number(match[1]) * 60 + minutes;
}

export function formatDuration(totalMinutes) {
  if (!Number.isInteger(totalMinutes) || totalMinutes < 0) throw new RangeError("시간은 0분 이상이어야 합니다.");
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}분`;
  if (minutes === 0) return `${hours}시간`;
  return `${hours}시간 ${minutes}분`;
}

/** Hours as a decimal (7 h 30 min -> 7.5), rounded to 2 decimals. */
export function decimalHours(totalMinutes) {
  return roundHalfUp(clean(totalMinutes / 60), 2);
}

/** Sum of durations written one per line (or separated by commas/spaces). */
export function sumDurations(text) {
  if (typeof text !== "string") throw new TypeError("시간을 입력해 주세요.");
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0) throw new TypeError("시간을 한 줄에 하나씩 입력해 주세요.");
  if (parts.length > 1000) throw new RangeError("한 번에 1,000개까지 계산할 수 있습니다.");
  const minutes = parts.reduce((sum, part) => sum + parseDuration(part), 0);
  return { minutes, count: parts.length };
}

/**
 * Worked time between a start and an end clock time on the same or the next day.
 * End earlier than start means the shift passes midnight; equal times mean 0 minutes.
 */
export function workedMinutes(startText, endText, breakMinutes = 0) {
  if (!Number.isInteger(breakMinutes) || breakMinutes < 0) throw new RangeError("휴게시간은 0분 이상의 정수로 입력해 주세요.");
  const start = parseClock(startText);
  const end = parseClock(endText);
  const overnight = end < start;
  const span = overnight ? end + 1440 - start : end - start;
  if (breakMinutes > span) throw new RangeError("휴게시간이 출근부터 퇴근까지의 시간보다 길 수 없습니다.");
  return { spanMinutes: span, workedMinutes: span - breakMinutes, overnight };
}
