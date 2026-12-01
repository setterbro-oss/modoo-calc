export const ROUND_UNITS = [1, 10, 100, 1000];

/**
 * Split a bill among `people`. Everything is integer arithmetic.
 * - roundUp: everyone pays the amount rounded UP to `unit`; the collected total can exceed the bill (surplus).
 * - roundDown: everyone pays the amount rounded DOWN to `unit`; the missing part (shortfall) is covered by one person.
 */
export function splitBill(total, people, unit = 1) {
  if (!Number.isInteger(total) || total < 0 || total > 1_000_000_000_000) {
    throw new RangeError("총금액은 0원 이상 1조 원 이하의 정수로 입력해 주세요.");
  }
  if (!Number.isInteger(people) || people < 1 || people > 10000) {
    throw new RangeError("인원은 1명 이상 10,000명 이하의 정수로 입력해 주세요.");
  }
  if (!ROUND_UNITS.includes(unit)) {
    throw new RangeError("반올림 단위는 1원, 10원, 100원, 1,000원 중에서 선택해 주세요.");
  }

  const divisor = people * unit;
  const remainder = total % divisor;
  const down = ((total - remainder) / divisor) * unit;
  const up = remainder === 0 ? down : down + unit;

  return {
    total, people, unit,
    roundUp: { perPerson: up, collected: up * people, surplus: up * people - total },
    roundDown: { perPerson: down, collected: down * people, shortfall: total - down * people }
  };
}
