import test from "node:test";
import assert from "node:assert/strict";
import { isValidPracticeDateKey, normalizePracticeDateKeys } from "../src/utils/practiceDateKeys.mjs";

test("accepts real calendar dates including leap day and early four-digit years", () => {
  for (const value of ["0001-01-01", "0099-12-31", "0100-01-01", "2024-02-29", "2026-12-17"]) {
    assert.equal(isValidPracticeDateKey(value), true, value);
  }
});

test("rejects impossible dates and malformed keys", () => {
  for (const value of ["2025-02-29", "2026-04-31", "2026-13-01", "2026-00-10", "2026-01-00", "26-01-01", "", null, 20261217]) {
    assert.equal(isValidPracticeDateKey(value), false, String(value));
  }
});

test("normalizes restored practice history without duplicates or invalid dates", () => {
  assert.deepEqual(
    normalizePracticeDateKeys(["2026-12-01", "2026-02-30", "2026-12-01", "2024-02-29", "bad"]),
    ["2026-12-01", "2024-02-29"]
  );
});

test("retains only the latest 90 valid entries in stored order", () => {
  const dates = Array.from({ length: 95 }, (_, index) => {
    const date = new Date(Date.UTC(2026, 0, index + 1));
    return date.toISOString().slice(0, 10);
  });
  const normalized = normalizePracticeDateKeys(dates);
  assert.equal(normalized.length, 90);
  assert.equal(normalized[0], "2026-01-06");
  assert.equal(normalized[89], "2026-04-05");
});
