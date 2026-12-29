import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./postgres.mjs";
const { readEntry, readStoredPlan, simProject, materialize } = await import(
  "../src/shared/workspace/model.ts"
);
const { card } = await import("../src/shared/workspace/catalog.ts");
const { saveEntry } = await import("../src/server/workspace/service.ts");
const { savePlan } = await import("../src/server/plan/service.ts");
const { seed } = await import("../src/server/plan/seed.ts");
const { addedBetween, byCreation } = await import("../src/client/core/dates.ts");
const { withTags, availableTags, hasTags } = await import("../src/client/knowledge/tags.ts");

test("library tags preserve spelling and match all selected tags without case or hash sensitivity", () => {
  const tags = withTags(["SQL"], "#sql, #Данни, План");
  assert.deepEqual(tags, ["SQL", "Данни", "План"]);
  assert.equal(availableTags([{ tags }, { tags: ["#SQL", "план"] }]).length, 3);
  assert.ok(hasTags({ tags }, ["данни", "SQL"]));
  assert.equal(hasTags({ tags }, ["данни", "English"]), false);
});

test("date filters include both local calendar boundaries, sorted dates put unknowns last", () => {
  const first = new Date(2026, 2, 29, 0).getTime();
  const last = new Date(2026, 2, 30, 0).getTime() - 1;
  const matches = (t) => addedBetween(t, "2026-03-29", "2026-03-29");
  assert.deepEqual([first - 1, first, last, last + 1, undefined].map(matches), [
    false,
    true,
    true,
    false,
    false,
  ]);
  assert.ok(addedBetween(undefined, "", ""));
  const list = [{}, { createdAt: first }, { createdAt: last }];
  assert.deepEqual(
    list.sort(byCreation("newest")).map((x) => x.createdAt),
    [last, first, undefined],
  );
  assert.deepEqual(
    list.sort(byCreation("oldest")).map((x) => x.createdAt),
    [first, last, undefined],
  );
});

test("database creation times survive edits, pinning and archiving, including revision-one legacy rows", async (t) => {
  const d = await testDatabase(t);
  const note = card("card-custom", "note", "Note", "First");
  const project = { ...simProject({ plan: seed, revision: 0 }, false), id: "project-client" };
  const course = { ...materialize("", []).items.find((item) => item.kind === "course"), id: "course-client" };
  const sheet = card("card-custom-sheet", "sheet", "Sheet", "Sample");
  const resource = card("card-custom-resource", "resource", "Resource", "Sample");
  for (const item of [note, project, course, sheet, resource]) {
    const start = Date.now();
    const first = await saveEntry(d, "a", item.id, 0, { ...item, createdAt: 1 });
    assert.ok(first.entry.createdAt >= start);
    const second = await saveEntry(d, "a", item.id, 1, { ...item, createdAt: 2, pin: true });
    assert.equal(first.entry.createdAt, second.entry.createdAt);
    if (item.kind === "card") assert.ok(second.entry.updatedAt >= first.entry.createdAt);
    const stored = await d.conn.query(
      "select entry_key as key, version, updated, data from workspace_entries where owner='a'",
    );
    assert.equal(
      materialize("", stored.rows).items.find((x) => x.id === item.id).createdAt,
      first.entry.createdAt,
    );
  }
  await d.conn.query(
    "insert into workspace_entries(owner,entry_key,version,updated,data) values ('b',$1,1,123,$2)",
    [project.id, JSON.stringify(project)],
  );
  const archived = await saveEntry(d, "b", project.id, 1, { ...project, archived: true });
  assert.equal(archived.entry.createdAt, 123);
  for (const record of [note, course]) {
    const data = JSON.stringify(record);
    assert.equal(readEntry({ data, version: 1, updated: "123" }).createdAt, 123);
    const edited = readEntry({ data, version: 2, updated: "456" });
    assert.equal(edited.createdAt, undefined);
    assert.equal(edited.updatedAt, 456);
  }
  const saved = readEntry({data:JSON.stringify({...note,createdAt:100}),version:2,updated:456});
  assert.equal(saved.createdAt,100);
  assert.equal(saved.updatedAt,456);
  const older = readEntry({ data: JSON.stringify(project), version: 3, updated: "123" });
  assert.equal(older.createdAt, undefined);
  assert.equal(older.updatedAt, 123);
  assert.equal(
    readEntry({ data: JSON.stringify({ ...note, id: "card-ddia" }), version: 1, updated: 123 }).createdAt,
    undefined,
  );
  const plan = await savePlan(d, "a", 0, seed);
  await savePlan(d, "a", 1, { ...seed, createdAt: 1 });
  const result = await d.conn.query("select * from plans where owner='a'");
  assert.equal(readStoredPlan(result.rows[0]).createdAt, plan.createdAt);
});

test("book covers survive validation and persistence without changing other books", async (t) => {
  const { bookCovers } = await import("../src/shared/workspace/catalog.ts");
  const { requestSchema } = await import("../src/shared/contracts/workspace.ts");
  const { archive } = await import("../src/server/recovery/archive.ts");
  const book = card("card-library-book", "book", "Database Internals", "Alex Petrov");
  const parse = (cover) => requestSchema.safeParse({ key: book.id, entry: { ...book, cover }, version: 0 });
  for (const cover of bookCovers) assert.equal(parse(cover).data.entry.cover, cover);
  assert.equal(parse("invalid").success, false);
  assert.equal(parse(undefined).success, true);
  const db = await testDatabase(t);
  await saveEntry(db, "a", book.id, 0, parse("wine").data.entry);
  await saveEntry(db, "a", book.id, 1, parse("mustard").data.entry);
  const { rows } = await db.conn.query(
    "select entry_key as key, version, data, updated from workspace_entries where owner='a'",
  );
  const { items } = materialize("", rows);
  assert.equal(items.find((i) => i.id === "card-ddia").cover, undefined);
  const copy = archive.parse({ workspace: [items.find((i) => i.id === book.id)] });
  assert.equal(copy.workspace[0].cover, "mustard");
});

test("library previews use local text, commands and host names without fetching remote images", async () => {
  const { LibraryCard } = await import("../src/client/knowledge/LibraryCard.tsx");
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const render = (item) => renderToStaticMarkup(createElement(LibraryCard, { item }));
  const html = render({
    ...card("card-r", "resource", "Docs"),
    url: "https://www.example.org/path/test.pdf?private=123",
  });
  assert.match(html, /example.org/);
  assert.match(html, /PDF/);
  assert.doesNotMatch(html, /private|<img|<iframe/);
  assert.match(render(card("card-s", "sheet", "Git", "", "git status")), /git status/);
  assert.match(render(card("card-n", "note", "Note", "**bold**")), />bold</);
  assert.match(render({ ...card("card-b", "book", "Book"), cover: "wine" }), /#8a1b4c/i);
});

test("the library defaults to medium while explicit sizes are respected", async () => {
  const { LibrarySizeSelect } = await import("../src/client/knowledge/LibrarySize.tsx");
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  for (const [librarySize, expected] of [
    [undefined, "medium"],
    ["large", "large"],
    ["small", "small"],
  ]) {
    const select = renderToStaticMarkup(createElement(LibrarySizeSelect, { value: librarySize }));
    assert.ok(select.includes('value="' + expected + '" selected'));
  }
});

test("Quick notes derive a short title without dropping long lines or Markdown", async () => {
  const { noteText } = await import("../src/client/knowledge/noteText.ts");
  assert.deepEqual(noteText("", "  Title\nA thought"), { name: "Title", details: "A thought" });
  assert.deepEqual(noteText(" Title ", "First\nSecond"), { name: "Title", details: "First\nSecond" });
  assert.deepEqual(noteText("", "One line"), { name: "One line", details: "One line" });
  const long = "x".repeat(145);
  assert.equal(noteText("", long).name.length, 120);
  assert.equal(noteText("", long).details, long);
  assert.deepEqual(noteText("", "## Header\nBody"), { name: "Header", details: "## Header\nBody" });
});

test("the first canvas follows the name of its lab until it is renamed", async () => {
  const { withLabName } = await import("../src/client/labs/studio/useStudio.ts");
  const owner = card("card-lab", "simulator", "Old");
  const state = { items: [{ canvas: "1", title: "Old" }, { canvas: "2", title: "Mine" }], active: { canvas: "1", title: "Old" } };
  const named = withLabName(state, owner, "Human Brain");
  assert.deepEqual(named.items.map((x) => x.title), ["Human Brain", "Mine"]);
  assert.equal(named.active.title, "Human Brain");
  assert.equal(withLabName(state, owner).active.title, "Old");
});
