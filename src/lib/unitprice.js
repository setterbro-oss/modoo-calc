import { clean } from "./number.js";

export const UNITS = {
  g: { category: "weight", factor: 1 },
  kg: { category: "weight", factor: 1000 },
  ml: { category: "volume", factor: 1 },
  L: { category: "volume", factor: 1000 },
  개: { category: "count", factor: 1 }
};

const BASES = {
  weight: { amount: 100, label: "100g당" },
  volume: { amount: 100, label: "100ml당" },
  count: { amount: 1, label: "1개당" }
};

/**
 * Compare unit prices. Items must use the same kind of unit (weight, volume or count).
 * items: [{ name?, price, quantity, unit }]
 */
export function compareUnitPrices(items) {
  if (!Array.isArray(items) || items.length < 2 || items.length > 6) {
    throw new RangeError("비교할 상품을 2개 이상 6개 이하로 입력해 주세요.");
  }

  let category = null;
  const perUnit = items.map((item) => {
    const unit = UNITS[item.unit];
    if (!unit) throw new RangeError("선택할 수 없는 단위입니다.");
    if (category === null) category = unit.category;
    if (unit.category !== category) {
      throw new RangeError("무게(g, kg), 부피(ml, L), 개수(개) 단위는 서로 비교할 수 없습니다.");
    }
    for (const value of [item.price, item.quantity]) {
      if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 1e9) {
        throw new RangeError("가격과 수량은 0보다 큰 숫자로 입력해 주세요.");
      }
    }
    return clean((item.price / (item.quantity * unit.factor)) * BASES[category].amount);
  });

  const lowest = Math.min(...perUnit);
  return {
    category,
    baseLabel: BASES[category].label,
    results: items.map((item, index) => ({
      index,
      name: item.name ?? "",
      unitPrice: perUnit[index],
      isCheapest: perUnit[index] === lowest,
      moreExpensivePercent: clean(((perUnit[index] - lowest) / lowest) * 100)
    }))
  };
}
