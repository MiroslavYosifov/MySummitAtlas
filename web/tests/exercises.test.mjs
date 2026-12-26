import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
const { move, card, questionTypes, questionTextSize } = await import(
  "../src/shared/workspace/catalog.ts"
);
const { requestSchema } = await import("../src/server/workspace/validation.ts");
const { questionFields, savedQuestions } = await import("../src/client/learning/questionRules.ts");
const { isCorrect, validate, mistakes, pasted } = await import("../src/client/labs/exercises/rules.ts");
const { blocks, quickCheck, heading } = await import("../src/client/labs/theoryBlocks.ts");

const first = {
  format: "single",
  question: "Missing?",
  options: ["404", "401"],
  answer: "404",
  hint: "Client error",
  explanation: "Not found",
};
const second = { format: "number", question: "Distance?", answer: "4", unit: "m", tolerance: 0.1 };
const base = {
  ...card("card-example", "exercise", "Example"),
  ...questionFields([first, second]),
  exerciseMode: "practice",
  shuffle: true,
  results: ["wrong", null],
};
const parse = (entry) => requestSchema.parse({ entry, key: entry.id, version: 1 }).entry;

test("exercise metadata stays with its question when the first row changes", () => {
  const stored = parse(base);
  assert.deepEqual(savedQuestions(stored), [first, second]);
  assert.equal(stored.details, first.question);
  assert.equal(stored.extra, first.answer);
  const reversed = parse({ ...stored, ...questionFields(move(savedQuestions(stored), 0, 1)) });
  assert.deepEqual(savedQuestions(reversed), [second, first]);
  assert.equal(reversed.results, undefined);
  assert.equal(reversed.firstQuestion.options, undefined);
  assert.deepEqual(
    savedQuestions(parse({ ...reversed, ...questionFields([{ question: "Plain", answer: "Text" }]) })),
    [{ question: "Plain", answer: "Text" }],
  );
  assert.equal(
    questionTextSize([first]),
    first.question.length + 3 + 6 + first.hint.length + first.explanation.length,
  );
});
test("results are bounded, exercise-only and tests keep mistakes hidden until finished", () => {
  assert.throws(() => parse({ ...base, results: ["wrong"] }));
  assert.throws(() => parse({ ...base, type: "note", moreQuestions: undefined }));
  assert.throws(() => parse({ ...base, firstQuestion: { format: "other" } }));
  assert.throws(() => parse({ ...base, firstQuestion: { options: Array(13).fill("a") } }));
  assert.throws(() => parse({ ...base, firstQuestion: { tolerance: -1 } }));
  assert.deepEqual(mistakes([base]), [first]);
  assert.deepEqual(mistakes([{ ...base, exerciseMode: "test" }]), []);
  assert.deepEqual(mistakes([{ ...base, exerciseMode: "test", results: ["wrong", "correct"] }]), [
    first,
  ]);
});
test("ten question formats survive validation and check the intended answers", () => {
  const examples = [
    [first, "404", "401"],
    [{ format: "multiple", options: ["a", "b", "c"], answer: "a\nb" }, "b\na", "a"],
    [{ format: "boolean", answer: "false" }, "false", "true"],
    [{ format: "open", answer: "Hello" }, " HELLO ", "bye"],
    [{ format: "gaps", answer: "red blue" }, "red  blue", "blue red"],
    [second, "4,1", "4.25"],
    [{ format: "code", answer: "let a = 0" }, "let a = 0", "let A = 0"],
    [{ format: "pairs", answer: "A | a\nB | b" }, "a\nb", "b\na"],
    [{ format: "order", answer: "a\nb" }, "a\nb", "b\na"],
    [{ format: "flash", answer: "Example" }, "example", "test"],
  ];
  assert.deepEqual(
    examples.map(([q]) => q.format),
    questionTypes,
  );
  const rows = examples.map(([q]) => ({ question: "Question?", ...q }));
  assert.deepEqual(savedQuestions(parse({ ...base, ...questionFields(rows) })), rows);
  examples.forEach(([, correct, incorrect], i) => {
    assert.equal(validate(rows[i]), "");
    assert.equal(isCorrect(rows[i], correct), true);
    assert.equal(isCorrect(rows[i], incorrect), false);
  });
  assert.ok(validate({ ...first, answer: "" }));
  assert.ok(validate({ ...first, options: ["404", "404"] }));
  assert.deepEqual(pasted("Q | A | B\n\nQ2 | A2"), [
    { question: "Q", answer: "A | B" },
    { question: "Q2", answer: "A2" },
  ]);
});
test("theory blocks preserve Markdown fences, blank lines, headings and inline review", () => {
  const text = "## Start\n\nBody\n\n```js\n## Not a heading\n\nx();\n```\n\n## End\n\n?? Why?\nBecause.";
  const items = blocks(text);
  assert.equal(items.join(""), text);
  assert.deepEqual(items.map(heading).filter(Boolean), ["Start", "End"]);
  assert.equal(items.filter((x) => x.includes("```")).length, 1);
  assert.deepEqual(quickCheck(items.at(-1)), { question: "Why?", answer: "Because." });
});
