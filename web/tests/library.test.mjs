import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./postgres.mjs";
const { readEntry, readStoredPlan, simProject, materialize } = await import(
  "../src/shared/workspace/model.ts"
);
const { card } = await import("../src/shared/workspace/catalog.ts");
const { saveEntry, savePlan } = await import("../src/server/recovery/storage.ts");
const { seed } = await import("../src/server/plan/seed.ts");
const { addedBetween, byCreation } = await import("../src/client/workspace/dates.ts");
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
  for (const item of [note, project]) {
    const start = Date.now();
    const first = await saveEntry(d, "a", item.id, 0, { ...item, createdAt: 1 });
    assert.ok(first.entry.createdAt >= start);
    const second = await saveEntry(d, "a", item.id, 1, { ...item, createdAt: 2, pin: true });
    assert.equal(first.entry.createdAt, second.entry.createdAt);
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
