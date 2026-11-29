"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const assert = require("node:assert/strict");

const dataPath = path.join(__dirname, "../src/data");
const advancedSource = fs.readFileSync(path.join(dataPath, "advancedLessons.js"), "utf8");
const context = { advancedLessons: null };
vm.runInNewContext(
  advancedSource.replace(/^export const advancedLessons\s*=/m, "advancedLessons ="),
  context,
  { timeout: 1000 }
);
const advancedLessons = Array.from(context.advancedLessons, lesson => ({
  ...lesson,
  extraExamples: Array.from(lesson.extraExamples || []),
  breakdown: Array.from(lesson.breakdown || [], row => Array.from(row)),
  quiz: Array.from(lesson.quiz || [], question => ({
    ...question,
    options: Array.from(question.options || [])
  }))
}));
const baseSource = fs.readFileSync(path.join(dataPath, "lessons.js"), "utf8");
const existingIds = new Set([...baseSource.matchAll(/\bid:\s*"([^"]+)"/g)].map(match => match[1]));

test("new grammar lessons are connected to the existing lesson export", () => {
  assert.match(baseSource, /import \{ advancedLessons \} from "\.\/advancedLessons";/);
  assert.match(baseSource, /export const lessons = \[\.\.\.baseLessons, \.\.\.advancedLessons\];/);
  assert.equal(advancedLessons.length, 4);
});

test("advanced lesson IDs are unique and do not duplicate existing topics", () => {
  const ids = advancedLessons.map(lesson => lesson.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.ok(id && !existingIds.has(id), "duplicate or missing lesson ID: " + id);
  }
});

test("every new lesson has original bilingual teaching content and valid quiz data", () => {
  for (const lesson of advancedLessons) {
    assert.ok(lesson.title && lesson.subtitle && lesson.rule && lesson.example);
    assert.ok(typeof lesson.urdu === "string" && /[\u0600-\u06FF]/.test(lesson.urdu));
    assert.ok(["Beginner", "Intermediate", "Advanced"].includes(lesson.level));
    assert.ok(Array.isArray(lesson.extraExamples) && lesson.extraExamples.length >= 3);
    assert.ok(Array.isArray(lesson.breakdown) && lesson.breakdown.length >= 2);
    assert.ok(Array.isArray(lesson.quiz) && lesson.quiz.length >= 5);

    const prompts = lesson.quiz.map(question => question.q.trim().toLowerCase());
    assert.equal(new Set(prompts).size, prompts.length, lesson.id + " has duplicate quiz prompts");
    for (const question of lesson.quiz) {
      assert.ok(question.q && question.why && question.urduWhy);
      assert.ok(/[\u0600-\u06FF]/.test(question.urduWhy), lesson.id + " has a missing Urdu-script explanation");
      assert.ok(Array.isArray(question.options) && question.options.length === 4);
      assert.ok(question.options.every(option => typeof option === "string" && option.trim()));
      assert.ok(Number.isInteger(question.answer) && question.answer >= 0 && question.answer < question.options.length);
    }
  }
});
