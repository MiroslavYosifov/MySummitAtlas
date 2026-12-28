import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
const { card } = await import("../src/shared/workspace/catalog.ts");
const { requestSchema } = await import("../src/server/workspace/validation.ts");
const q = await import("../src/client/knowledge/quickRecord.ts");

test("switching the record type keeps the title and shared fields and never replaces typed text", () => {
  const note = { ...card("card-n", "note", "", "Clean Code\nRead again"), tags: ["books"], lessonRef: "course-a:one" };
  const book = q.carry(note, card("card-b", "book"));
  assert.equal(book.name, "Clean Code");
  assert.deepEqual([book.id, book.type, book.tags, book.lessonRef], ["card-b", "book", ["books"], "course-a:one"]);
  assert.equal(q.carry(note, card("card-b", "book", "Mine")).name, "Mine");
  assert.equal(q.carry(book, note).details, note.details);
  assert.equal(q.carry(book, card("card-m", "note")).details, "Clean Code");
  assert.equal(q.hasOwnText(note, "Clean Code"), true);
  assert.equal(q.hasOwnText(card("card-m", "note", "", "Clean Code"), "Clean Code"), false);
  assert.equal(q.hasOwnText(book, "Clean Code"), false);
});

test("books accept an ISBN and reject a mistyped one", () => {
  const link = (url, type = "book") => q.recordLink({ type, url });
  assert.equal(link("978-0-13-235088-4"), "https://openlibrary.org/isbn/9780132350884");
  assert.equal(link("ISBN 0-306-40615-2"), "https://openlibrary.org/isbn/0306406152");
  assert.equal(link("978-0-13-235088-5"), null);
  assert.equal(link(""), "");
  assert.equal(link("example.com/a"), "https://example.com/a");
  assert.equal(link("http://example.com", "resource"), null);
  assert.equal(q.linkName("https://www.example.com/docs/"), "example.com/docs");
});

test("code keeps its language and previews without the fence", () => {
  assert.equal(q.codeBlock("", "ls -la"), "ls -la");
  assert.equal(q.codeBlock("sql", "SELECT 1;\n"), "```sql\nSELECT 1;\n```");
  assert.equal(q.codeBlock("sql", "```js\n1\n```"), "```js\n1\n```");
  assert.equal(q.plainCode("```sql\nSELECT 1;\n```"), "SELECT 1;");
});

test("a finished exercise is due again after its interval", () => {
  const day = 86400000;
  const done = { ...card("card-e", "exercise", "E"), status: 2, repeat: "weekly", updatedAt: 1000 };
  assert.equal(q.repeatDue(done, 1000 + 6 * day), false);
  assert.equal(q.repeatDue(done, 1000 + 7 * day), true);
  assert.equal(q.repeatDue({ ...done, status: 1 }, 1000 + 9 * day), false);
  assert.equal(q.repeatDue({ ...done, repeat: undefined }, 1000 + 9 * day), false);
});

test("the server stores the new fields and still accepts older records", () => {
  const parse = (entry) => requestSchema.safeParse({ entry, key: entry.id, version: 0 });
  const entry = (type, extra) => ({ ...card("card-x", type, "X"), ...extra });
  assert.equal(parse(entry("book", { page: 42 })).data.entry.page, 42);
  assert.equal(parse(entry("resource", { url: "https://example.com/", review: "todo", resourceKind: "docs" })).data.entry.review, "todo");
  assert.equal(parse(entry("exercise", { difficulty: "hard", repeat: "daily" })).data.entry.repeat, "daily");
  assert.equal(parse(entry("book", { page: -1 })).success, false);
  assert.equal(parse(entry("exercise", { repeat: "yearly" })).success, false);
  assert.equal(parse(entry("sheet", {})).success, true);
});
