import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./postgres.mjs";
const { saveEntry } = await import("../src/server/workspace/service.ts");
const { savePlan } = await import("../src/server/plan/service.ts");
const { restore, stamp } = await import("../src/server/recovery/archive.ts");
const { card } = await import("../src/shared/workspace/catalog.ts");
const { newTopic, looseLab } = await import("../src/shared/labs/labTree.ts");
const { defaults, materialize } = await import("../src/shared/workspace/model.ts");
const { cleanWorkspace } = await import("../src/shared/workspace/references.ts");
const { emptyPlan } = await import("../src/shared/plan/model.ts");
const { seed } = await import("../src/server/plan/seed.ts");
const graph = (...pairs) => ({ id: "graph-links", kind: "graph", pairs });

test("Existing user overrides survive removal of samples, obsolete layout and stale links", () => {
  const mine = card("card-masters", "application", "My own plan");
  const records = [
    mine,
    {
      ...defaults("")[0],
      homeLayout: ["focus", "recent", "progress"],
      focus: ["project-sim", "card-masters"],
    },
    graph(["card-ddia", "card-masters"], ["project-sim", "card-git"]),
  ];
  const library = materialize(
    "",
    records.map((e) => ({ key: e.id, version: 1, data: JSON.stringify(e) })),
  );
  const plan = emptyPlan();
  assert.equal(plan.tasks.length, 0);
  const view = cleanWorkspace({ library, snapshot: { plan, revision: 0 } });
  const find = (id) => view.library.items.find((e) => e.id === id);
  assert.equal(find("card-masters").name, mine.name);
  assert.deepEqual(find("profile").homeLayout, ["focus"]);
  assert.deepEqual(find("profile").focus, ["card-masters"]);
  assert.deepEqual(find("graph-links").pairs, [["card-ddia", "card-masters"]]);
  assert.equal(
    cleanWorkspace({ library, snapshot: { plan: seed, revision: 1 } }).library.items.find(
      (e) => e.id === "graph-links",
    ).pairs.length,
    2,
  );
});

test("Both endpoints must resolve inside the caller's transaction, including nested and legacy links", async (t) => {
  const db = await testDatabase(t);
  const save = (owner, e, version = 0) => saveEntry(db, owner, e.id, version, e);
  const note = card("card-private", "note", "Private");
  const topic = newTopic(looseLab, "My Lab");
  const course = { ...defaults("").find((e) => e.kind === "course"), id: "course-private" };
  const ref = course.id + ":" + course.lessons[0].id;
  const read = topic.id.replace("topic-", "read-");
  const task = "task:project-sim:" + seed.tasks[0].id;
  const decision = "decision:" + seed.decisions[0].id;
  for (const e of [note, topic, course]) assert.equal((await save("a", e)).version, 1);
  assert.equal((await savePlan(db, "a", 0, seed)).revision, 1);
  for (const key of [note.id, topic.id, read, ref, task, decision, "card-missing"]) {
    for (const pair of [
      [key, "card-ddia"],
      ["card-ddia", key],
    ])
      assert.equal(await save("b", graph(pair)), "invalid");
  }
  assert.equal(await save("b", { ...graph(), detached: [[ref, note.id]] }), "invalid");
  assert.equal(await save("b", { ...card("card-b", "note", "Other"), lessonRef: ref }), "invalid");
  assert.equal(
    await save("b", {
      ...defaults("").find((e) => e.kind === "course"),
      lessons: [{ id: "l", name: "One", done: false, links: [note.id] }],
    }),
    "invalid",
  );
  assert.equal(
    await savePlan(db, "b", 0, { ...seed, tasks: [{ ...seed.tasks[0], lessonRef: ref }] }),
    "invalid",
  );
  assert.equal(await stamp(db, "b"), "0:0:0");
  const edges = graph([note.id, ref], [ref, read], [task, decision], ["card-ddia", topic.id]);
  assert.equal((await save("a", edges)).version, 1);
  assert.equal((await saveEntry(db, "a", "card-ddia", 0, null)).version, 1);
  assert.equal(await save("a", edges, 1), "invalid");
  assert.equal((await save("b", { ...note, name: "Same ID, different owner" })).version, 1);
  assert.equal((await save("b", graph([note.id, "card-ddia"]))).version, 1);
});
test("Restore validates the resulting owner workspace, not skipped or foreign records", async (t) => {
  const db = await testDatabase(t);
  const note = card("card-archive", "note", "Imported");
  const topic = newTopic(looseLab, "Imported lab");
  const links = graph([note.id, topic.id]);
  await saveEntry(db, "a", topic.id, 0, topic);
  const before = await stamp(db, "b");
  const apply = (workspace, replace = true, existing = []) =>
    restore(db, "b", { workspace }, before, replace, existing);
  assert.equal(await apply([note, links]), "invalid");
  assert.equal(await apply([note, links, topic], false, [topic.id]), "invalid");
  assert.equal(await stamp(db, "b"), before);
  assert.equal(await apply([links, note, topic]), 3);
});
