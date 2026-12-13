export function gradeFor(percentage: number) {
  if (percentage >= 85) return "ممتاز";
  if (percentage >= 75) return "جيد جداً";
  if (percentage >= 65) return "جيد";
  if (percentage >= 50) return "مقبول";
  return "راسب";
}

export function pct(score: number, max: number) {
  return max > 0 ? Math.round((score / max) * 10000) / 100 : 0;
}

export function summarize(rows: { score: number; maxScore: number }[]) {
  const total = rows.reduce((a, r) => a + r.score, 0);
  const max = rows.reduce((a, r) => a + r.maxScore, 0);
  const percentage = pct(total, max);
  return { total, max, percentage, grade: gradeFor(percentage) };
}
