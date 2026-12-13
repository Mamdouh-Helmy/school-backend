import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { gradeFor, pct, summarize } from "../src/lib/grades";
import { todayStr } from "../src/lib/dates";

describe("grades and dates", () => {
  it("computes percentages and Arabic grade labels accurately", () => {
    assert.equal(pct(45, 50), 90);
    assert.equal(pct(10, 0), 0);

    assert.equal(gradeFor(85), "ممتاز");
    assert.equal(gradeFor(75), "جيد جداً");
    assert.equal(gradeFor(65), "جيد");
    assert.equal(gradeFor(50), "مقبول");
    assert.equal(gradeFor(49.99), "راسب");
  });

  it("summarizes exam rows into total, max, percentage, and grade", () => {
    const s = summarize([
      { score: 40, maxScore: 50 },
      { score: 45, maxScore: 50 },
    ]);
    assert.deepEqual(s, { total: 85, max: 100, percentage: 85, grade: "ممتاز" });
    assert.deepEqual(summarize([]), { total: 0, max: 0, percentage: 0, grade: "راسب" });
  });

  it("formats todayStr as YYYY-MM-DD in school timezone", () => {
    const formatted = todayStr(new Date("2026-03-15T12:00:00Z"));
    assert.match(formatted, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(formatted, "2026-03-15");
  });
});
