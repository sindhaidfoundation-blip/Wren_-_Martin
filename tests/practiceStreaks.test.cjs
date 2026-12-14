const test = require("node:test");
const assert = require("node:assert/strict");
let calculatePracticeStreaks;
test.before(async () => {
  ({ calculatePracticeStreaks } = await import("../src/utils/practiceStreaks.mjs"));
});

test("counts a streak through today", () => {
  assert.deepEqual(calculatePracticeStreaks(["2026-12-03", "2026-12-04", "2026-12-05"], "2026-12-05"), {
    currentStreak: 3, longestStreak: 3, activeDays: 3, lastPracticeDate: "2026-12-05"
  });
});

test("keeps yesterday's streak current when today is not complete", () => {
  const result = calculatePracticeStreaks(["2026-12-02", "2026-12-03", "2026-12-04"], "2026-12-05");
  assert.equal(result.currentStreak, 3);
});

test("resets the current streak after a missed day", () => {
  const result = calculatePracticeStreaks(["2026-12-01", "2026-12-03"], "2026-12-05");
  assert.equal(result.currentStreak, 0);
  assert.equal(result.longestStreak, 1);
});

test("deduplicates dates and ignores impossible calendar dates", () => {
  const result = calculatePracticeStreaks(["2026-02-28", "2026-02-28", "2026-03-01", "2026-02-30", "bad"], "2026-03-01");
  assert.equal(result.currentStreak, 2);
  assert.equal(result.activeDays, 2);
});

test("handles leap day as a real calendar day", () => {
  const result = calculatePracticeStreaks(["2024-02-28", "2024-02-29", "2024-03-01"], "2024-03-01");
  assert.equal(result.currentStreak, 3);
  assert.equal(result.longestStreak, 3);
});

test("finds longest streak independently of current streak", () => {
  const result = calculatePracticeStreaks(["2026-11-01", "2026-11-02", "2026-11-03", "2026-12-05"], "2026-12-05");
  assert.equal(result.currentStreak, 1);
  assert.equal(result.longestStreak, 3);
});

test("returns an empty summary and rejects invalid today", () => {
  assert.deepEqual(calculatePracticeStreaks([], "2026-12-05"), {
    currentStreak: 0, longestStreak: 0, activeDays: 0, lastPracticeDate: null
  });
  assert.throws(() => calculatePracticeStreaks([], "2026-02-30"), /valid YYYY-MM-DD/);
});

test("ignores future-dated records", () => {
  const result = calculatePracticeStreaks(["2026-12-04", "2026-12-06"], "2026-12-05");
  assert.equal(result.currentStreak, 1);
  assert.equal(result.activeDays, 1);
  assert.equal(result.lastPracticeDate, "2026-12-04");
});

test("retains a lifetime best after older dates roll out of recent history", () => {
  const result = calculatePracticeStreaks(["2026-12-03", "2026-12-04", "2026-12-05"], "2026-12-05", 24);
  assert.equal(result.currentStreak, 3);
  assert.equal(result.longestStreak, 24);
});
