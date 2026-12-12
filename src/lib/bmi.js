import { clean, roundHalfUp } from "./number.js";

// Korean Society for the Study of Obesity cut-offs (adults): 18.5 / 23 / 25 / 30 / 35.
export const BMI_CATEGORIES = [
  { upTo: 18.5, key: "underweight", label: "저체중", range: "18.5 미만" },
  { upTo: 23, key: "normal", label: "정상", range: "18.5 이상 23 미만" },
  { upTo: 25, key: "preobese", label: "비만 전 단계(과체중)", range: "23 이상 25 미만" },
  { upTo: 30, key: "obese1", label: "1단계 비만", range: "25 이상 30 미만" },
  { upTo: 35, key: "obese2", label: "2단계 비만", range: "30 이상 35 미만" },
  { upTo: Infinity, key: "obese3", label: "3단계 비만", range: "35 이상" }
];

/**
 * BMI = weight(kg) / height(m)^2.
 * - The category is decided from the exact (unrounded) BMI, so 22.96 is "정상" (below 23).
 * - `bmi` is the value to show: normally rounded to 1 decimal (half up). When that rounding would
 *   push the shown number onto a cut-off while the exact value is still below it (22.96 -> 23.0),
 *   it is shown with 2 decimals, cut off (not rounded), so the number and the category never disagree.
 * - `bmiDigits` tells how many decimals to display (1 or 2).
 */
export function calculateBmi(heightCm, weightKg) {
  for (const value of [heightCm, weightKg]) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new TypeError("키와 몸무게를 숫자로 입력해 주세요.");
    }
  }
  if (heightCm < 100 || heightCm > 250) throw new RangeError("키는 100cm 이상 250cm 이하로 입력해 주세요.");
  if (weightKg < 20 || weightKg > 300) throw new RangeError("몸무게는 20kg 이상 300kg 이하로 입력해 주세요.");

  const rawBmi = clean((weightKg * 10000) / (heightCm * heightCm));
  const category = BMI_CATEGORIES.find((item) => rawBmi < item.upTo);

  const rounded = roundHalfUp(rawBmi, 1);
  const roundedCategory = BMI_CATEGORIES.find((item) => rounded < item.upTo);
  const needsTwoDecimals = roundedCategory.key !== category.key;
  const bmi = needsTwoDecimals ? Math.floor(clean(rawBmi * 100)) / 100 : rounded;

  const squared = heightCm * heightCm;
  return {
    bmi,
    bmiDigits: needsTwoDecimals ? 2 : 1,
    rawBmi,
    key: category.key,
    label: category.label,
    // weights for BMI 18.5 (inclusive) and 23 (exclusive), rounded to 1 decimal: approximate bounds
    normalMinKg: roundHalfUp(clean((18.5 * squared) / 10000), 1),
    normalMaxKg: roundHalfUp(clean((23 * squared) / 10000), 1)
  };
}
