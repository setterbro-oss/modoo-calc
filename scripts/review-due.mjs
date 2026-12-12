// 점검 기한이 지났거나 아직 점검하지 않은 페이지를 보여 준다. 항상 종료 코드 0이다(알림용).
// 사용: npm run review:due  (기준일 바꾸기: node scripts/review-due.mjs 2027-04-01)
import { calculators } from "../src/data/calculators.js";

const today = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const rows = calculators
  .filter((c) => c.review)
  .map((c) => ({
    slug: c.slug,
    lastReviewed: c.review.lastReviewed ?? "미점검",
    nextReview: c.review.nextReview,
    due: c.review.nextReview <= today,
    topics: c.review.topics
  }));

for (const r of rows) {
  console.log(`${r.due ? "[기한 지남]" : "[예정]"} ${r.slug}  최근 점검: ${r.lastReviewed}  다음 점검: ${r.nextReview}\n    점검 항목: ${r.topics}`);
}
console.log(`\n기준일 ${today}: 기한 지난 페이지 ${rows.filter((r) => r.due).length}개 / 점검 대상 ${rows.length}개`);
