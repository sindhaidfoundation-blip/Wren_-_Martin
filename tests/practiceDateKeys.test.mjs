import test from "node:test";
import assert from "node:assert/strict";
import { isValidPracticeDateKey, normalizePracticeDateKeys } from "../src/utils/practiceDateKeys.mjs";

test("accepts valid dates and leap days", () => {
  assert.equal(isValidPracticeDateKey("2024-02-29"), true);
  assert.equal(isValidPracticeDateKey("2026-12-24"), true);
  assert.equal(isValidPracticeDateKey("0001-01-01"), true);
});

test("rejects impossible and malformed dates", () => {
  for (const value of ["2026-02-29", "2026-02-30", "2026-04-31", "2026-13-01", "26-01-01", "", null]) {
    assert.equal(isValidPracticeDateKey(value), false);
  }
});

test("removes duplicates and retains the latest 90 valid entries", () => {
  const dates = Array.from({ length: 95 }, (_, index) => new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10));
  const result = normalizePracticeDateKeys([dates[0], ...dates, "2026-02-30"]);
  assert.equal(result.length, 90);
  assert.equal(result[0], dates[5]);
  assert.equal(result.at(-1), dates.at(-1));
});

test("returns an empty history for non-array input", () => {
  assert.deepEqual(normalizePracticeDateKeys(null), []);
});
