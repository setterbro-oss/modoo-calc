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
 * BMI = weight(kg) / height(m)^2, rounded to 1 decimal (half up). The category is decided
 * from the rounded value, so the number shown and the category always agree.
 */
export function calculateBmi(heightCm, weightKg) {
  for (const value of [heightCm, weightKg]) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new TypeError("키와 몸무게를 숫자로 입력해 주세요.");
    }
  }
  if (heightCm < 100 || heightCm > 250) throw new RangeError("키는 100cm 이상 250cm 이하로 입력해 주세요.");
  if (weightKg < 20 || weightKg > 300) throw new RangeError("몸무게는 20kg 이상 300kg 이하로 입력해 주세요.");

  const bmi = roundHalfUp(clean((weightKg * 10000) / (heightCm * heightCm)), 1);
  const category = BMI_CATEGORIES.find((item) => bmi < item.upTo);
  const squared = heightCm * heightCm;

  return {
    bmi,
    key: category.key,
    label: category.label,
    normalMinKg: roundHalfUp(clean((18.5 * squared) / 10000), 1),
    normalMaxKg: roundHalfUp(clean((22.9 * squared) / 10000), 1)
  };
}
