"use strict";

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function nonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function clampPercent(value, fallback) {
  return Number.isInteger(value) && value >= 0 && value <= 100 ? value : fallback;
}

function allowedIds(validLessonIds) {
  if (validLessonIds instanceof Set) return validLessonIds;
  if (Array.isArray(validLessonIds)) return new Set(validLessonIds.filter(id => typeof id === "string"));
  return null;
}

function sanitizeLessonMastery(raw, validLessonIds) {
  if (!isRecord(raw)) return {};
  const allowed = allowedIds(validLessonIds);
  const result = {};

  Object.keys(raw).forEach(lessonId => {
    const item = raw[lessonId];
    if (!lessonId.trim() || (allowed && !allowed.has(lessonId)) || !isRecord(item)) return;

    const attempts = nonNegativeInteger(item.attempts);
    const questionsAssessed = nonNegativeInteger(item.questionsAssessed);
    const correctAnswers = nonNegativeInteger(item.correctAnswers);
    if (attempts < 1 || questionsAssessed < 1 || correctAnswers > questionsAssessed) return;

    const accuracy = Math.round((correctAnswers / questionsAssessed) * 100);
    result[lessonId] = {
      attempts,
      questionsAssessed,
      correctAnswers,
      bestPercent: Math.max(accuracy, clampPercent(item.bestPercent, accuracy)),
      lastPercent: clampPercent(item.lastPercent, accuracy),
      lastPracticed: isDateKey(item.lastPracticed) ? item.lastPracticed : null
    };
  });

  return result;
}

function mergeLessonMastery(existing, breakdown, date) {
  const next = sanitizeLessonMastery(existing);
  if (!Array.isArray(breakdown)) return next;

  const grouped = new Map();
  breakdown.forEach(item => {
    if (
      !isRecord(item) ||
      typeof item.lessonId !== "string" ||
      !item.lessonId.trim() ||
      !Number.isSafeInteger(item.total) ||
      item.total < 1 ||
      !Number.isSafeInteger(item.correct) ||
      item.correct < 0 ||
      item.correct > item.total
    ) return;

    const previous = grouped.get(item.lessonId) || { total: 0, correct: 0 };
    previous.total += item.total;
    previous.correct += item.correct;
    grouped.set(item.lessonId, previous);
  });

  grouped.forEach((result, lessonId) => {
    const previous = next[lessonId] || {
      attempts: 0,
      questionsAssessed: 0,
      correctAnswers: 0,
      bestPercent: 0,
      lastPercent: 0,
      lastPracticed: null
    };
    const percent = Math.round((result.correct / result.total) * 100);
    const questionsAssessed = previous.questionsAssessed + result.total;
    const correctAnswers = previous.correctAnswers + result.correct;
    next[lessonId] = {
      attempts: previous.attempts + 1,
      questionsAssessed,
      correctAnswers,
      bestPercent: Math.max(previous.bestPercent, percent),
      lastPercent: percent,
      lastPracticed: isDateKey(date) ? date : previous.lastPracticed
    };
  });

  return next;
}

function buildLessonMasteryFromHistory(history, validLessonIds) {
  if (!Array.isArray(history)) return {};
  let mastery = {};

  // Quiz history is stored newest first; replay oldest first so lastPracticed
  // and lastPercent describe the most recent attempt for each topic.
  history.slice().reverse().forEach(attempt => {
    if (!isRecord(attempt)) return;
    let breakdown = Array.isArray(attempt.lessonBreakdown)
      ? attempt.lessonBreakdown
      : [];
    if (!breakdown.length && typeof attempt.lessonId === "string") {
      breakdown = [{
        lessonId: attempt.lessonId,
        total: attempt.total,
        correct: attempt.correct
      }];
    }
    mastery = mergeLessonMastery(mastery, breakdown, attempt.date);
  });

  return sanitizeLessonMastery(mastery, validLessonIds);
}

function getLessonMastery(raw, lessonId) {
  const item = isRecord(raw) && isRecord(raw[lessonId]) ? raw[lessonId] : null;
  if (!item) {
    return {
      attempts: 0,
      questionsAssessed: 0,
      correctAnswers: 0,
      accuracyPercent: 0,
      bestPercent: 0,
      lastPercent: null,
      lastPracticed: null,
      masteryLabel: "Not started",
      isMastered: false
    };
  }

  const questionsAssessed = nonNegativeInteger(item.questionsAssessed);
  const correctAnswers = Math.min(questionsAssessed, nonNegativeInteger(item.correctAnswers));
  const accuracyPercent = questionsAssessed ? Math.round((correctAnswers / questionsAssessed) * 100) : 0;
  const isMastered = questionsAssessed >= 10 && accuracyPercent >= 90;
  const masteryLabel = isMastered
    ? "Mastered"
    : accuracyPercent >= 80
      ? "Strong"
      : accuracyPercent >= 60
        ? "Developing"
        : "Needs practice";

  return {
    attempts: nonNegativeInteger(item.attempts),
    questionsAssessed,
    correctAnswers,
    accuracyPercent,
    bestPercent: clampPercent(item.bestPercent, accuracyPercent),
    lastPercent: clampPercent(item.lastPercent, accuracyPercent),
    lastPracticed: isDateKey(item.lastPracticed) ? item.lastPracticed : null,
    masteryLabel,
    isMastered
  };
}

module.exports = {
  buildLessonMasteryFromHistory,
  getLessonMastery,
  mergeLessonMastery,
  sanitizeLessonMastery
};
