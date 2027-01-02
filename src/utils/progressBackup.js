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

function createEmptyStats() {
  return {
    quizzesTaken: 0,
    questionsAnsweredCorrectly: 0,
    dailySessions: 0,
    lastPracticeDate: null,
    dailyPracticeDates: [],
    longestPracticeStreak: 0,
    quizHistory: [],
    wrongAnswers: []
  };
}

function sanitizeLessonBreakdown(raw, validLessonIds) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(item =>
      isRecord(item) &&
      typeof item.lessonId === "string" &&
      validLessonIds.has(item.lessonId) &&
      Number.isSafeInteger(item.total) &&
      item.total > 0 &&
      Number.isSafeInteger(item.correct) &&
      item.correct >= 0 &&
      item.correct <= item.total
    )
    .map(item => ({
      lessonId: item.lessonId,
      correct: item.correct,
      total: item.total
    }));
}

function sanitizeStats(raw, validLessonIds) {
  if (!isRecord(raw)) return createEmptyStats();

  const dailyPracticeDates = Array.isArray(raw.dailyPracticeDates)
    ? [...new Set(raw.dailyPracticeDates.filter(isDateKey))].sort().slice(-90)
    : [];

  const quizHistory = Array.isArray(raw.quizHistory)
    ? raw.quizHistory
      .filter(item =>
        isRecord(item) &&
        typeof item.title === "string" &&
        item.title.trim() &&
        Number.isSafeInteger(item.total) &&
        item.total > 0 &&
        Number.isSafeInteger(item.correct) &&
        item.correct >= 0 &&
        item.correct <= item.total
      )
      .slice(0, 20)
      .map(item => ({
        title: item.title.trim().slice(0, 160),
        lessonId: typeof item.lessonId === "string" && validLessonIds.has(item.lessonId) ? item.lessonId : null,
        date: isDateKey(item.date) ? item.date : null,
        correct: item.correct,
        total: item.total,
        percent: Math.round((item.correct / item.total) * 100),
        lessonBreakdown: sanitizeLessonBreakdown(item.lessonBreakdown, validLessonIds)
      }))
    : [];

  const wrongAnswers = Array.isArray(raw.wrongAnswers)
    ? raw.wrongAnswers
      .filter(item =>
        isRecord(item) &&
        typeof item.question === "string" &&
        item.question.trim() &&
        typeof item.correctAnswer === "string"
      )
      .slice(0, 50)
      .map(item => {
        const options = Array.isArray(item.options) && item.options.every(option => typeof option === "string")
          ? item.options.slice(0, 6)
          : [];
        const answer = Number.isInteger(item.answer) && item.answer >= 0 && item.answer < options.length
          ? item.answer
          : null;
        return {
          question: item.question.trim().slice(0, 1200),
          options,
          answer,
          selectedAnswer: typeof item.selectedAnswer === "string" ? item.selectedAnswer.slice(0, 500) : "Not answered",
          correctAnswer: item.correctAnswer.slice(0, 500),
          explanation: typeof item.explanation === "string" ? item.explanation.slice(0, 2400) : "",
          lessonTitle: typeof item.lessonTitle === "string" ? item.lessonTitle.slice(0, 160) : "Practice",
          lessonId: typeof item.lessonId === "string" && validLessonIds.has(item.lessonId) ? item.lessonId : null,
          date: isDateKey(item.date) ? item.date : null
        };
      })
    : [];

  const preservedFields = {};
  Object.keys(raw).forEach(key => {
    if (![
      "quizzesTaken",
      "questionsAnsweredCorrectly",
      "dailySessions",
      "lastPracticeDate",
      "dailyPracticeDates",
      "longestPracticeStreak",
      "quizHistory",
      "wrongAnswers"
    ].includes(key)) {
      preservedFields[key] = raw[key];
    }
  });

  return {
    ...preservedFields,
    quizzesTaken: nonNegativeInteger(raw.quizzesTaken),
    questionsAnsweredCorrectly: nonNegativeInteger(raw.questionsAnsweredCorrectly),
    dailySessions: nonNegativeInteger(raw.dailySessions),
    lastPracticeDate: isDateKey(raw.lastPracticeDate) ? raw.lastPracticeDate : null,
    dailyPracticeDates,
    longestPracticeStreak: nonNegativeInteger(raw.longestPracticeStreak),
    quizHistory,
    wrongAnswers
  };
}

function sanitizeExamQuestion(raw, validLessonIds) {
  if (
    !isRecord(raw) ||
    typeof raw.q !== "string" ||
    !raw.q.trim() ||
    !Array.isArray(raw.options) ||
    raw.options.length < 2 ||
    raw.options.length > 6 ||
    raw.options.some(option => typeof option !== "string" || !option.trim()) ||
    !Number.isInteger(raw.answer) ||
    raw.answer < 0 ||
    raw.answer >= raw.options.length
  ) return null;

  const question = {
    q: raw.q.trim().slice(0, 1200),
    options: raw.options.map(option => option.trim().slice(0, 500)),
    answer: raw.answer,
    why: typeof raw.why === "string" ? raw.why.slice(0, 2400) : ""
  };
  if (typeof raw.urduWhy === "string") question.urduWhy = raw.urduWhy.slice(0, 2400);
  if (typeof raw.lessonTitle === "string") question.lessonTitle = raw.lessonTitle.slice(0, 160);
  if (typeof raw.lessonId === "string" && validLessonIds.has(raw.lessonId)) question.lessonId = raw.lessonId;
  return question;
}

function sanitizeExamSession(raw, fullCourseQuestions, validLessonIds) {
  if (!isRecord(raw) || !Array.isArray(fullCourseQuestions) || fullCourseQuestions.length < 1) return null;
  if (
    !Number.isFinite(raw.deadline) ||
    !Number.isSafeInteger(raw.totalQuestions) ||
    raw.totalQuestions < 1 ||
    raw.totalQuestions > 500
  ) return null;

  let questions;
  if (Array.isArray(raw.questions)) {
    if (raw.questions.length !== raw.totalQuestions) return null;
    questions = raw.questions.map(question => sanitizeExamQuestion(question, validLessonIds));
  } else {
    // Older releases stored only the count and answers. Lessons are appended
    // to the course, so keep the matching prefix for those legacy sessions.
    if (raw.totalQuestions > fullCourseQuestions.length) return null;
    questions = fullCourseQuestions
      .slice(0, raw.totalQuestions)
      .map(question => sanitizeExamQuestion(question, validLessonIds));
  }
  if (!questions.length || questions.some(question => !question)) return null;

  const answers = {};
  if (isRecord(raw.answers)) {
    Object.keys(raw.answers).forEach(key => {
      if (!/^(0|[1-9]\d*)$/.test(key)) return;
      const index = Number(key);
      const answer = raw.answers[key];
      const options = questions[index] && questions[index].options;
      if (
        Number.isSafeInteger(index) &&
        index >= 0 &&
        index < questions.length &&
        Number.isInteger(answer) &&
        answer >= 0 &&
        answer < options.length
      ) {
        answers[index] = answer;
      }
    });
  }

  return {
    deadline: raw.deadline,
    totalQuestions: questions.length,
    questions,
    answers,
    certificateId: typeof raw.certificateId === "string" ? raw.certificateId.slice(0, 100) : null
  };
}

function parseProgressSnapshot(raw, lessonIds, fullCourseQuestions) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch (_error) {
      return null;
    }
  }
  if (!isRecord(parsed)) return null;
  if (
    parsed.schemaVersion !== undefined &&
    (!Number.isInteger(parsed.schemaVersion) || parsed.schemaVersion < 1 || parsed.schemaVersion > 2)
  ) return null;

  const hasRecognisedData =
    Array.isArray(parsed.completed) ||
    isRecord(parsed.stats) ||
    isRecord(parsed.examSession) ||
    isRecord(parsed.quizSession);
  if (!hasRecognisedData) return null;

  const validLessonIds = new Set(
    Array.isArray(lessonIds) ? lessonIds.filter(id => typeof id === "string") : []
  );
  const completed = Array.isArray(parsed.completed)
    ? [...new Set(parsed.completed.filter(id => typeof id === "string" && validLessonIds.has(id)))]
    : [];
  const questions = Array.isArray(fullCourseQuestions) ? fullCourseQuestions : [];
  const examSession = sanitizeExamSession(parsed.examSession, questions, validLessonIds);

  // Preserve additional app-owned fields so a newer feature can coexist with
  // this backup layer without having its data silently discarded.
  return {
    ...parsed,
    completed,
    stats: sanitizeStats(parsed.stats, validLessonIds),
    examSession
  };
}

function selectProgressSnapshot(primaryRaw, backupRaw, lessonIds, fullCourseQuestions) {
  const primary = parseProgressSnapshot(primaryRaw, lessonIds, fullCourseQuestions);
  if (primary) return { source: "primary", data: primary };

  const backup = parseProgressSnapshot(backupRaw, lessonIds, fullCourseQuestions);
  if (backup) return { source: "backup", data: backup };

  return null;
}

function serializeProgressSnapshot(data, savedAt = Date.now()) {
  const payload = isRecord(data) ? data : {};
  return JSON.stringify({
    ...payload,
    schemaVersion: 2,
    savedAt: Number.isFinite(savedAt) ? savedAt : Date.now()
  });
}

function createProgressBackupWriter(storage, primaryKey, backupKey, lessonIds, fullCourseQuestions, onError) {
  let pendingWrite = Promise.resolve();

  return function writeProgress(snapshot) {
    pendingWrite = pendingWrite
      .catch(() => undefined)
      .then(async () => {
        let previous = null;
        try {
          previous = await storage.getItem(primaryKey);
        } catch (_readError) {
          // A read failure must not prevent the current snapshot from being saved.
        }

        if (previous && parseProgressSnapshot(previous, lessonIds, fullCourseQuestions)) {
          try {
            await storage.setItem(backupKey, previous);
          } catch (_backupError) {
            // The primary save is more important than rotating the backup.
          }
        }

        await storage.setItem(primaryKey, snapshot);
      })
      .catch(error => {
        if (typeof onError === "function") {
          try {
            onError(error);
          } catch (_callbackError) {
            // An error reporter must not break later writes.
          }
        }
      });

    return pendingWrite;
  };
}

module.exports = {
  createEmptyStats,
  createProgressBackupWriter,
  parseProgressSnapshot,
  selectProgressSnapshot,
  serializeProgressSnapshot
};
