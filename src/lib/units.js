import { clean } from "./number.js";

// Every factor is an exact ratio [numerator, denominator] to the group's base unit.
export const UNIT_GROUPS = {
  length: {
    label: "길이", base: "m",
    units: {
      mm: { label: "밀리미터(mm)", ratio: [1, 1000] },
      cm: { label: "센티미터(cm)", ratio: [1, 100] },
      m: { label: "미터(m)", ratio: [1, 1] },
      km: { label: "킬로미터(km)", ratio: [1000, 1] },
      in: { label: "인치(in)", ratio: [254, 10000] },
      ft: { label: "피트(ft)", ratio: [3048, 10000] },
      yd: { label: "야드(yd)", ratio: [9144, 10000] },
      mi: { label: "마일(mi)", ratio: [1609344, 1000] }
    }
  },
  weight: {
    label: "무게", base: "g",
    units: {
      mg: { label: "밀리그램(mg)", ratio: [1, 1000] },
      g: { label: "그램(g)", ratio: [1, 1] },
      kg: { label: "킬로그램(kg)", ratio: [1000, 1] },
      t: { label: "톤(t)", ratio: [1000000, 1] },
      oz: { label: "온스(oz)", ratio: [28349523125, 1000000000] },
      lb: { label: "파운드(lb)", ratio: [45359237, 100000] }
    }
  },
  volume: {
    label: "부피", base: "L",
    units: {
      ml: { label: "밀리리터(ml)", ratio: [1, 1000] },
      L: { label: "리터(L)", ratio: [1, 1] },
      floz: { label: "액량 온스(미국 fl oz)", ratio: [295735295625, 10000000000000] },
      cup: { label: "컵(미국 cup)", ratio: [2365882365, 10000000000] },
      gal: { label: "갤런(미국 gal)", ratio: [3785411784, 1000000000] }
    }
  },
  area: {
    label: "넓이", base: "m²",
    units: {
      sqm: { label: "제곱미터(㎡)", ratio: [1, 1] },
      sqkm: { label: "제곱킬로미터(㎢)", ratio: [1000000, 1] },
      ha: { label: "헥타르(ha)", ratio: [10000, 1] },
      pyeong: { label: "평", ratio: [400, 121] },
      sqft: { label: "제곱피트(ft²)", ratio: [9290304, 100000000] },
      acre: { label: "에이커(acre)", ratio: [40468564224, 10000000] }
    }
  },
  speed: {
    label: "속도", base: "m/s",
    units: {
      ms: { label: "미터/초(m/s)", ratio: [1, 1] },
      kmh: { label: "킬로미터/시(km/h)", ratio: [5, 18] },
      mph: { label: "마일/시(mph)", ratio: [44704, 100000] },
      knot: { label: "노트(kn)", ratio: [1852, 3600] }
    }
  },
  temperature: {
    label: "온도", base: "°C",
    units: {
      C: { label: "섭씨(°C)" },
      F: { label: "화씨(°F)" },
      K: { label: "켈빈(K)" }
    }
  }
};

const ABSOLUTE_ZERO_C = -273.15;

function toCelsius(value, unit) {
  if (unit === "C") return value;
  if (unit === "F") return clean(((value - 32) * 5) / 9);
  return clean(value - 273.15);
}

function fromCelsius(celsius, unit) {
  if (unit === "C") return celsius;
  if (unit === "F") return clean((celsius * 9) / 5 + 32);
  return clean(celsius + 273.15);
}

/**
 * Convert `value` between two units of the same group. Ratios are exact, so the only
 * rounding is the 15-digit cleanup of the final floating-point result.
 */
export function convertUnit(groupKey, value, fromUnit, toUnit) {
  const group = UNIT_GROUPS[groupKey];
  if (!group) throw new RangeError("지원하지 않는 단위 종류입니다.");
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError("숫자를 입력해 주세요.");
  if (Math.abs(value) > 1e15) throw new RangeError("너무 큰 값은 변환할 수 없습니다.");
  const from = group.units[fromUnit];
  const to = group.units[toUnit];
  if (!from || !to) throw new RangeError("선택할 수 없는 단위입니다.");

  if (groupKey === "temperature") {
    const celsius = toCelsius(value, fromUnit);
    if (celsius < ABSOLUTE_ZERO_C - 1e-9) throw new RangeError("절대영도(-273.15°C)보다 낮은 온도는 없습니다.");
    return fromCelsius(celsius, toUnit);
  }
  const [fromNum, fromDen] = from.ratio;
  const [toNum, toDen] = to.ratio;
  return clean((value * fromNum * toDen) / (fromDen * toNum));
}
