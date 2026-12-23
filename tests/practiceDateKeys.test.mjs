import test from "node:test";
import assert from "node:assert/strict";
import { isValidPracticeDateKey, normalizePracticeDateKeys } from "../src/utils/practiceDateKeys.mjs";

test("accepts valid dates, leap days, and early four-digit years", () => {
  for (const value of ["0001-01-01", "0099-12-31", "0100-01-01", "2024-02-29", "2026-12-23"]) {
    assert.equal(isValidPracticeDateKey(value), true, value);
  }
});

test("rejects malformed and impossible calendar dates", () => {
  for (const value of ["2026-02-29", "2026-02-30", "2026-04-31", "2026-13-01", "26-01-01", "2026-1-01", "", null]) {
    assert.equal(isValidPracticeDateKey(value), false, String(value));
  }
});

test("normalizes duplicates while preserving the newest 90 entries", () => {
  const values = Array.from({ length: 95 }, (_, index) => {
    const date = new Date(Date.UTC(2026, 0, 1 + index));
    return date.toISOString().slice(0, 10);
  });
  const result = normalizePracticeDateKeys([values[0], ...values, "2026-02-30", values[94]]);
  assert.equal(result.length, 90);
  assert.equal(result[0], values[5]);
  assert.equal(result.at(-1), values[94]);
});

test("returns an empty list for non-array input", () => {
  assert.deepEqual(normalizePracticeDateKeys(null), []);
});
