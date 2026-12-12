// Grade points are stored in tenths (4.5 -> 45) so all sums are exact integers.
export const SCALES = {
  "4.5": {
    label: "4.5 만점",
    order: ["A+", "A0", "B+", "B0", "C+", "C0", "D+", "D0", "F"],
    tenths: { "A+": 45, A0: 40, "B+": 35, B0: 30, "C+": 25, C0: 20, "D+": 15, D0: 10, F: 0 }
  },
  "4.3": {
    label: "4.3 만점",
    order: ["A+", "A0", "A-", "B+", "B0", "B-", "C+", "C0", "C-", "D+", "D0", "D-", "F"],
    tenths: {
      "A+": 43, A0: 40, "A-": 37, "B+": 33, B0: 30, "B-": 27,
      "C+": 23, C0: 20, "C-": 17, "D+": 13, D0: 10, "D-": 7, F: 0
    }
  }
};

/** Value used for pass/fail courses; they are not part of the average. */
export const PASS_FAIL = "P/NP";

export function gradePoint(scaleKey, grade) {
  const scale = Object.hasOwn(SCALES, scaleKey) ? SCALES[scaleKey] : undefined;
  if (!scale) throw new RangeError("지원하지 않는 만점 기준입니다.");
  if (!Object.hasOwn(scale.tenths, grade)) throw new RangeError("선택할 수 없는 성적입니다.");
  return scale.tenths[grade] / 10;
}

/**
 * Weighted grade point average. Rounded to 2 decimals, exact halves rounded up.
 * courses: [{ credits, grade }]. Credits may have one decimal place.
 */
export function calculateGpa(courses, scaleKey) {
  const scale = Object.hasOwn(SCALES, scaleKey) ? SCALES[scaleKey] : undefined;
  if (!scale) throw new RangeError("지원하지 않는 만점 기준입니다.");
  if (!Array.isArray(courses) || courses.length === 0) {
    throw new RangeError("과목을 하나 이상 입력해 주세요.");
  }
  if (courses.length > 60) throw new RangeError("과목은 60개까지 입력할 수 있습니다.");

  let creditsTenths = 0;
  let excludedTenths = 0;
  let weighted = 0; // credits(tenths) x points(tenths)

  for (const course of courses) {
    const credits = course.credits;
    if (typeof credits !== "number" || !Number.isFinite(credits) || credits <= 0 || credits > 30) {
      throw new RangeError("학점은 0보다 크고 30 이하인 숫자로 입력해 주세요.");
    }
    const c10 = Math.round(credits * 10);
    if (Math.abs(credits * 10 - c10) > 1e-9) {
      throw new RangeError("학점은 소수점 첫째 자리까지 입력할 수 있습니다.");
    }
    if (course.grade === PASS_FAIL) {
      excludedTenths += c10;
      continue;
    }
    if (!Object.hasOwn(scale.tenths, course.grade)) throw new RangeError("선택할 수 없는 성적입니다.");
    creditsTenths += c10;
    weighted += c10 * scale.tenths[course.grade];
  }

  if (creditsTenths === 0) throw new RangeError("평점에 반영되는 과목이 없습니다.");

  // average = weighted / (creditsTenths * 10); in hundredths: weighted * 10 / creditsTenths
  const numerator = weighted * 10;
  const hundredths = Math.floor((2 * numerator + creditsTenths) / (2 * creditsTenths));

  return {
    scale: scaleKey,
    gpa: hundredths / 100,
    gpaText: (hundredths / 100).toFixed(2),
    totalCredits: creditsTenths / 10,
    excludedCredits: excludedTenths / 10,
    maxPoint: Number(scaleKey)
  };
}
