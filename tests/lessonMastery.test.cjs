"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildLessonMasteryFromHistory,
  getLessonMastery,
  mergeLessonMastery,
  sanitizeLessonMastery
} = require("../src/utils/lessonMastery");
const { restoreProgress } = require("../src/utils/progressStorage");

test("topic mastery combines question totals instead of averaging quiz percentages", () => {
  let mastery = mergeLessonMastery({}, [
    { lessonId: "verbs", correct: 3, total: 4 }
  ], "2026-11-28");
  mastery = mergeLessonMastery(mastery, [
    { lessonId: "verbs", correct: 1, total: 2 }
  ], "2026-11-29");

  assert.deepEqual(mastery.verbs, {
    attempts: 2,
    questionsAssessed: 6,
    correctAnswers: 4,
    bestPercent: 75,
    lastPercent: 50,
    lastPracticed: "2026-11-29"
  });
  assert.equal(getLessonMastery(mastery, "verbs").accuracyPercent, 67);
});

test("duplicate topic rows in one exam count as one attempt", () => {
  const mastery = mergeLessonMastery({}, [
    { lessonId: "nouns", correct: 2, total: 3 },
    { lessonId: "nouns", correct: 1, total: 2 }
  ], "2026-11-29");

  assert.equal(mastery.nouns.attempts, 1);
  assert.equal(mastery.nouns.questionsAssessed, 5);
  assert.equal(mastery.nouns.correctAnswers, 3);
});

test("mastery requires at least ten assessed questions and ninety percent accuracy", () => {
  const shortRun = mergeLessonMastery({}, [
    { lessonId: "adjectives", correct: 9, total: 9 }
  ], "2026-11-29");
  const strongRun = mergeLessonMastery(shortRun, [
    { lessonId: "adjectives", correct: 1, total: 1 }
  ], "2026-11-30");

  assert.equal(getLessonMastery(shortRun, "adjectives").masteryLabel, "Strong");
  assert.equal(getLessonMastery(strongRun, "adjectives").masteryLabel, "Mastered");
});

test("a full-course breakdown updates each topic independently", () => {
  const mastery = mergeLessonMastery({}, [
    { lessonId: "nouns", correct: 4, total: 5 },
    { lessonId: "verbs", correct: 2, total: 5 }
  ], "2026-11-29");

  assert.equal(mastery.nouns.questionsAssessed, 5);
  assert.equal(mastery.nouns.correctAnswers, 4);
  assert.equal(mastery.verbs.questionsAssessed, 5);
  assert.equal(mastery.verbs.correctAnswers, 2);
});

test("an invalid new date does not erase the previous practice date", () => {
  const first = mergeLessonMastery({}, [
    { lessonId: "nouns", correct: 2, total: 3 }
  ], "2026-11-28");
  const next = mergeLessonMastery(first, [
    { lessonId: "nouns", correct: 1, total: 2 }
  ], "not-a-date");

  assert.equal(next.nouns.lastPracticed, "2026-11-28");
});

test("invalid mastery records and unknown lesson IDs are discarded", () => {
  const cleaned = sanitizeLessonMastery({
    verbs: { attempts: 2, questionsAssessed: 5, correctAnswers: 4, bestPercent: 80, lastPercent: 60, lastPracticed: "2026-11-29" },
    unknown: { attempts: 1, questionsAssessed: 1, correctAnswers: 1 },
    broken: { attempts: 1, questionsAssessed: 2, correctAnswers: 3 }
  }, ["verbs"]);

  assert.deepEqual(Object.keys(cleaned), ["verbs"]);
  assert.equal(cleaned.verbs.bestPercent, 80);
});

test("legacy quiz history is replayed oldest-first to restore durable topic mastery", () => {
  const mastery = buildLessonMasteryFromHistory([
    { title: "Recent", lessonId: "verbs", total: 2, correct: 1, date: "2026-11-29" },
    { title: "Earlier", lessonId: "verbs", total: 4, correct: 4, date: "2026-11-28" }
  ], ["verbs"]);

  assert.equal(mastery.verbs.attempts, 2);
  assert.equal(mastery.verbs.questionsAssessed, 6);
  assert.equal(mastery.verbs.correctAnswers, 5);
  assert.equal(mastery.verbs.lastPercent, 50);
  assert.equal(mastery.verbs.lastPracticed, "2026-11-29");
});

test("progress restoration migrates older saved quiz history without losing topic scores", () => {
  const restored = restoreProgress({
    stats: {
      quizzesTaken: 2,
      quizHistory: [
        { title: "Recent verbs", lessonId: "verbs", total: 2, correct: 1, date: "2026-11-29" },
        { title: "Earlier verbs", lessonId: "verbs", total: 4, correct: 4, date: "2026-11-28" }
      ]
    }
  }, ["verbs"], []);

  assert.equal(restored.stats.lessonMastery.verbs.questionsAssessed, 6);
  assert.equal(restored.stats.lessonMastery.verbs.correctAnswers, 5);
  assert.equal(restored.stats.lessonMastery.verbs.lastPracticed, "2026-11-29");
});

test("daily and untied questions do not create false lesson mastery", () => {
  const restored = restoreProgress({
    stats: {
      quizHistory: [{ title: "Daily practice", lessonId: null, total: 10, correct: 8, date: "2026-11-29" }]
    }
  }, ["verbs"], []);

  assert.deepEqual(restored.stats.lessonMastery, {});
});
