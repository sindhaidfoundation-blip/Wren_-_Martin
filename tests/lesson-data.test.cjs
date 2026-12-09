const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const sourcePath = path.join(__dirname, "..", "src", "data", "lessons.js");
const source = fs.readFileSync(sourcePath, "utf8");
const executable = source.replace(/\bexport const\b/g, "const") +
  "\nmodule.exports = { lessons, sindhiTranslations, dailyQuestions };";
const sandbox = { module: { exports: {} } };
vm.runInNewContext(executable, sandbox, { filename: sourcePath });
const { lessons, dailyQuestions } = sandbox.module.exports;

function validQuestion(question, label) {
  assert.ok(question && typeof question === "object", label + ": question must be an object or tuple");

  // The original advanced clause lessons use the legacy tuple format:
  // [prompt, options, correctIndex, explanation]. Newer lessons use objects.
  const normalized = Array.isArray(question)
    ? { q: question[0], options: question[1], answer: question[2], why: question[3] }
    : question;

  if (Array.isArray(question)) {
    assert.equal(question.length, 4, label + ": legacy question tuple must have four entries");
  }

  assert.equal(typeof normalized.q, "string", label + ": prompt must be text");
  assert.ok(normalized.q.trim().length > 0, label + ": prompt must not be empty");
  assert.ok(Array.isArray(normalized.options), label + ": options must be an array");
  assert.ok(normalized.options.length >= 2, label + ": provide at least two options");
  normalized.options.forEach((option, index) => {
    assert.equal(typeof option, "string", label + ": option " + index + " must be text");
    assert.ok(option.trim().length > 0, label + ": option " + index + " must not be empty");
  });
  assert.ok(Number.isInteger(normalized.answer), label + ": answer must be an integer index");
  assert.ok(normalized.answer >= 0 && normalized.answer < normalized.options.length,
    label + ": answer index must point to an available option");
  assert.equal(typeof normalized.why, "string", label + ": explanation must be text");
  assert.ok(normalized.why.trim().length > 0, label + ": explanation must not be empty");
}

test("grammar lesson bank has unique IDs and complete bilingual teaching content", () => {
  assert.ok(Array.isArray(lessons) && lessons.length > 0, "lesson bank must not be empty");
  const ids = new Set();
  for (const [index, lesson] of lessons.entries()) {
    const label = "lesson[" + index + "]";
    assert.ok(lesson && typeof lesson === "object", label + " must be an object");
    assert.equal(typeof lesson.id, "string", label + " needs an ID");
    assert.ok(lesson.id.trim(), label + " ID must not be empty");
    assert.ok(!ids.has(lesson.id), "duplicate lesson ID: " + lesson.id);
    ids.add(lesson.id);
    for (const field of ["title", "rule", "example", "urdu"]) {
      assert.equal(typeof lesson[field], "string", lesson.id + ": " + field + " must be text");
      assert.ok(lesson[field].trim(), lesson.id + ": " + field + " must not be empty");
    }
    assert.match(lesson.urdu, /[\u0600-\u06FF]/,
      lesson.id + ": Urdu explanation should contain Urdu/Arabic-script characters");
    assert.ok(Array.isArray(lesson.quiz), lesson.id + ": quiz must be an array");
    assert.ok(lesson.quiz.length > 0, lesson.id + ": every lesson must include at least one practice question");
    lesson.quiz.forEach((question, questionIndex) =>
      validQuestion(question, lesson.id + " quiz[" + questionIndex + "]"));
  }
});

test("daily practice questions have valid answer indexes and explanations", () => {
  assert.ok(Array.isArray(dailyQuestions) && dailyQuestions.length > 0,
    "daily question bank must not be empty");
  dailyQuestions.forEach((question, index) =>
    validQuestion(question, "dailyQuestions[" + index + "]"));
});

test("lesson IDs are stable slug-like keys suitable for saved progress", () => {
  for (const lesson of lessons) {
    assert.match(lesson.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "lesson ID must be a lowercase hyphenated key: " + lesson.id);
  }
});
