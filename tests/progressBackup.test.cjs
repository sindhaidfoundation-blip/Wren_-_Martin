"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createProgressBackupWriter,
  parseProgressSnapshot,
  selectProgressSnapshot,
  serializeProgressSnapshot
} = require("../src/utils/progressBackup");

const lessonIds = ["sentence", "nouns"];
const questions = [
  { q: "Question one", options: ["A", "B", "C", "D"], answer: 2, why: "C is correct.", lessonId: "sentence", lessonTitle: "The Sentence" },
  { q: "Question two", options: ["True", "False"], answer: 0, why: "True is correct.", lessonId: "nouns", lessonTitle: "Nouns" }
];

function validSnapshot(overrides = {}) {
  return {
    completed: ["sentence"],
    stats: {
      quizzesTaken: 2,
      questionsAnsweredCorrectly: 5,
      dailySessions: 1,
      lastPracticeDate: "2026-12-01",
      dailyPracticeDates: ["2026-11-30", "2026-12-01"],
      quizHistory: [{ title: "Nouns", correct: 2, total: 2, lessonId: "nouns", date: "2026-12-01" }],
      wrongAnswers: []
    },
    examSession: {
      deadline: 1900000000000,
      totalQuestions: 2,
      answers: { 0: 2, 1: 1 },
      certificateId: "WM-TEST"
    },
    ...overrides
  };
}

test("reads the existing unversioned progress format", () => {
  const restored = parseProgressSnapshot(JSON.stringify(validSnapshot()), lessonIds, questions);
  assert.ok(restored);
  assert.equal(restored.schemaVersion, undefined);
  assert.deepEqual(restored.completed, ["sentence"]);
  assert.equal(restored.stats.quizHistory[0].percent, 100);
  assert.equal(restored.examSession.answers[0], 2);
});

test("writes and reads a versioned snapshot without changing its app data", () => {
  const snapshot = serializeProgressSnapshot(validSnapshot(), 123456);
  const restored = parseProgressSnapshot(snapshot, lessonIds, questions);
  assert.equal(restored.schemaVersion, 2);
  assert.equal(restored.savedAt, 123456);
  assert.deepEqual(restored.completed, ["sentence"]);
  assert.equal(restored.stats.quizzesTaken, 2);
});

test("rejects unreadable JSON and unsupported future schema versions", () => {
  assert.equal(parseProgressSnapshot("{broken", lessonIds, questions), null);
  assert.equal(parseProgressSnapshot({ schemaVersion: 99, completed: [] }, lessonIds, questions), null);
  assert.equal(parseProgressSnapshot({}, lessonIds, questions), null);
});

test("sanitizes the lifetime best streak as a non-negative safe integer", () => {
  const valid = parseProgressSnapshot({
    completed: [],
    stats: { longestPracticeStreak: 42 }
  }, lessonIds, questions);
  assert.equal(valid.stats.longestPracticeStreak, 42);

  for (const invalid of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1, "42", null]) {
    const restored = parseProgressSnapshot({
      completed: [],
      stats: { longestPracticeStreak: invalid }
    }, lessonIds, questions);
    assert.equal(restored.stats.longestPracticeStreak, 0);
  }
});

test("filters unknown lessons, impossible dates and invalid history records", () => {
  const restored = parseProgressSnapshot({
    completed: ["sentence", "missing", "sentence"],
    stats: {
      lastPracticeDate: "2026-02-31",
      dailyPracticeDates: ["2026-12-01", "2026-02-31", "2026-12-01"],
      quizHistory: [
        { title: "Valid", correct: 1, total: 2, lessonId: "sentence", date: "2026-12-01" },
        { title: "Invalid score", correct: 3, total: 2 }
      ],
      wrongAnswers: []
    }
  }, lessonIds, questions);

  assert.deepEqual(restored.completed, ["sentence"]);
  assert.equal(restored.stats.lastPracticeDate, null);
  assert.deepEqual(restored.stats.dailyPracticeDates, ["2026-12-01"]);
  assert.equal(restored.stats.quizHistory.length, 1);
  assert.equal(restored.stats.quizHistory[0].percent, 50);
});

test("preserves app-owned progress extensions such as cumulative lesson mastery", () => {
  const mastery = {
    nouns: {
      attempts: 3,
      questionsAssessed: 15,
      correctAnswers: 13,
      accuracyPercent: 87
    }
  };
  const restored = parseProgressSnapshot({
    completed: [],
    stats: { lessonMastery: mastery }
  }, lessonIds, questions);

  assert.deepEqual(restored.stats.lessonMastery, mastery);
});

test("keeps a wrong answer's original option indexes and explanations", () => {
  const restored = parseProgressSnapshot({
    completed: [],
    stats: {
      wrongAnswers: [{
        question: "Choose the noun.",
        options: ["quickly", "garden", "under"],
        answer: 1,
        selectedAnswer: "quickly",
        correctAnswer: "garden",
        explanation: "A garden names a place.",
        lessonTitle: "Nouns",
        lessonId: "nouns",
        date: "2026-12-01"
      }]
    }
  }, lessonIds, questions);

  assert.equal(restored.stats.wrongAnswers[0].answer, 1);
  assert.equal(restored.stats.wrongAnswers[0].options[1], "garden");
  assert.equal(restored.stats.wrongAnswers[0].explanation, "A garden names a place.");
});

test("drops only an incompatible exam session while preserving learning progress", () => {
  const restored = parseProgressSnapshot(validSnapshot({
    examSession: {
      deadline: 1900000000000,
      totalQuestions: 3,
      answers: { 0: 1 }
    }
  }), lessonIds, questions);

  assert.deepEqual(restored.completed, ["sentence"]);
  assert.equal(restored.stats.quizzesTaken, 2);
  assert.equal(restored.examSession, null);
});

test("restores the exact saved exam questions after the course bank expands", () => {
  const savedQuestions = [
    { q: "Old question one", options: ["A", "B", "C"], answer: 1, why: "B is correct.", lessonId: "sentence", lessonTitle: "The Sentence" },
    { q: "Old question two", options: ["Yes", "No"], answer: 0, why: "Yes is correct.", lessonId: "nouns", lessonTitle: "Nouns" }
  ];
  const expandedBank = [...questions, { q: "New question", options: ["New", "Added"], answer: 0, why: "New is correct." }];
  const restored = parseProgressSnapshot(validSnapshot({
    examSession: {
      deadline: 1900000000000,
      totalQuestions: savedQuestions.length,
      questions: savedQuestions,
      answers: { 0: 1, 1: 0 }
    }
  }), lessonIds, expandedBank);

  assert.deepEqual(restored.examSession.questions.map(item => item.q), ["Old question one", "Old question two"]);
  assert.deepEqual(restored.examSession.answers, { 0: 1, 1: 0 });
  assert.equal(restored.examSession.questions[0].options[1], "B");
});

test("restores a legacy exam as the matching prefix when lessons are appended", () => {
  const expandedBank = [...questions, { q: "New question", options: ["New", "Added"], answer: 0, why: "New is correct." }];
  const restored = parseProgressSnapshot(validSnapshot(), lessonIds, expandedBank);

  assert.equal(restored.examSession.questions.length, 2);
  assert.equal(restored.examSession.questions[0].options[0], "A");
});

test("rejects an invalid saved exam question snapshot without losing other progress", () => {
  const restored = parseProgressSnapshot(validSnapshot({
    examSession: {
      deadline: 1900000000000,
      totalQuestions: 1,
      questions: [{ q: "Broken", options: ["Only one"], answer: 0 }],
      answers: { 0: 0 }
    }
  }), lessonIds, questions);

  assert.deepEqual(restored.completed, ["sentence"]);
  assert.equal(restored.stats.quizzesTaken, 2);
  assert.equal(restored.examSession, null);
});

test("restores the backup when the primary snapshot is corrupt", () => {
  const backup = serializeProgressSnapshot(validSnapshot(), 123);
  const restored = selectProgressSnapshot("{broken", backup, lessonIds, questions);
  assert.equal(restored.source, "backup");
  assert.deepEqual(restored.data.completed, ["sentence"]);
});

test("prefers the primary snapshot when both copies are valid", () => {
  const primary = serializeProgressSnapshot(validSnapshot({ completed: ["nouns"] }), 200);
  const backup = serializeProgressSnapshot(validSnapshot(), 100);
  const restored = selectProgressSnapshot(primary, backup, lessonIds, questions);
  assert.equal(restored.source, "primary");
  assert.deepEqual(restored.data.completed, ["nouns"]);
});

test("returns no snapshot when both copies are unreadable", () => {
  assert.equal(selectProgressSnapshot("broken", "{also broken", lessonIds, questions), null);
});

test("rotates the previous valid primary into the backup before saving", async () => {
  const store = new Map();
  const storage = {
    async getItem(key) { return store.has(key) ? store.get(key) : null; },
    async setItem(key, value) { store.set(key, value); }
  };
  const write = createProgressBackupWriter(storage, "primary", "backup", lessonIds, questions);
  const first = serializeProgressSnapshot(validSnapshot({ completed: ["sentence"] }), 1);
  const second = serializeProgressSnapshot(validSnapshot({ completed: ["nouns"] }), 2);

  await write(first);
  assert.equal(store.has("backup"), false);
  await write(second);

  assert.equal(store.get("backup"), first);
  assert.equal(store.get("primary"), second);
});

test("does not replace a valid backup with an unreadable primary", async () => {
  const store = new Map([["primary", "corrupt"], ["backup", "previous-valid-backup"]]);
  const storage = {
    async getItem(key) { return store.get(key) ?? null; },
    async setItem(key, value) { store.set(key, value); }
  };
  const write = createProgressBackupWriter(storage, "primary", "backup", lessonIds, questions);
  const next = serializeProgressSnapshot(validSnapshot(), 3);

  await write(next);
  assert.equal(store.get("backup"), "previous-valid-backup");
  assert.equal(store.get("primary"), next);
});

test("serializes concurrent writes so the newest snapshot remains primary", async () => {
  const store = new Map();
  const storage = {
    async getItem(key) { return store.get(key) ?? null; },
    async setItem(key, value) {
      await new Promise(resolve => setTimeout(resolve, 2));
      store.set(key, value);
    }
  };
  const write = createProgressBackupWriter(storage, "primary", "backup", lessonIds, questions);
  const first = serializeProgressSnapshot(validSnapshot(), 10);
  const second = serializeProgressSnapshot(validSnapshot({ completed: ["nouns"] }), 20);

  await Promise.all([write(first), write(second)]);
  assert.equal(store.get("primary"), second);
  assert.equal(store.get("backup"), first);
});

test("a backup write failure does not block the primary save", async () => {
  const store = new Map([["primary", serializeProgressSnapshot(validSnapshot(), 1)]]);
  const storage = {
    async getItem(key) { return store.get(key) ?? null; },
    async setItem(key, value) {
      if (key === "backup") throw new Error("backup unavailable");
      store.set(key, value);
    }
  };
  const write = createProgressBackupWriter(storage, "primary", "backup", lessonIds, questions);
  const next = serializeProgressSnapshot(validSnapshot({ completed: ["nouns"] }), 2);

  await write(next);
  assert.equal(store.get("primary"), next);
});

test("a storage read failure does not block the primary save", async () => {
  const store = new Map();
  const storage = {
    async getItem() { throw new Error("read unavailable"); },
    async setItem(key, value) { store.set(key, value); }
  };
  const write = createProgressBackupWriter(storage, "primary", "backup", lessonIds, questions);
  const next = serializeProgressSnapshot(validSnapshot(), 4);

  await write(next);
  assert.equal(store.get("primary"), next);
});


test("reports a primary save failure and allows the queued writer to recover", async () => {
  const store = new Map([["primary", serializeProgressSnapshot(validSnapshot(), 1)]]);
  const errors = [];
  let failNextPrimaryWrite = true;
  const storage = {
    async getItem(key) { return store.get(key) ?? null; },
    async setItem(key, value) {
      if (key === "primary" && failNextPrimaryWrite) {
        failNextPrimaryWrite = false;
        throw new Error("disk full");
      }
      store.set(key, value);
    }
  };
  const write = createProgressBackupWriter(
    storage,
    "primary",
    "backup",
    lessonIds,
    questions,
    error => errors.push(error.message)
  );
  const failed = serializeProgressSnapshot(validSnapshot({ completed: ["sentence"] }), 2);
  const recovered = serializeProgressSnapshot(validSnapshot({ completed: ["nouns"] }), 3);

  await write(failed);
  assert.deepEqual(errors, ["disk full"]);
  assert.notEqual(store.get("primary"), failed);

  await write(recovered);
  assert.equal(store.get("primary"), recovered);
  assert.deepEqual(errors, ["disk full"]);
});

test("an error callback failure does not poison later queued writes", async () => {
  const store = new Map([["primary", serializeProgressSnapshot(validSnapshot(), 1)]]);
  let failNextPrimaryWrite = true;
  const storage = {
    async getItem(key) { return store.get(key) ?? null; },
    async setItem(key, value) {
      if (key === "primary" && failNextPrimaryWrite) {
        failNextPrimaryWrite = false;
        throw new Error("temporary storage failure");
      }
      store.set(key, value);
    }
  };
  const write = createProgressBackupWriter(
    storage,
    "primary",
    "backup",
    lessonIds,
    questions,
    () => { throw new Error("reporter failure"); }
  );
  const failed = serializeProgressSnapshot(validSnapshot({ completed: ["sentence"] }), 2);
  const recovered = serializeProgressSnapshot(validSnapshot({ completed: ["nouns"] }), 3);

  await write(failed);
  assert.notEqual(store.get("primary"), failed);

  await write(recovered);
  assert.equal(store.get("primary"), recovered);
});
