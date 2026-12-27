import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./postgres.mjs";
const { initializeTutorial } = await import("../src/server/workspace/initialize-tutorial.ts");
const { tutorialId, tutorial } = await import("../src/server/workspace/tutorial.ts");
const { handleLab } = await import("../src/server/labs/handler.ts");
const { archive } = await import("../src/server/recovery/archive.ts");
const { saveEntry, removeLabTree } = await import("../src/server/recovery/storage.ts");
const { materialize, defaults } = await import("../src/shared/workspace/model.ts");
const { linkIndex, checkReferences } = await import("../src/shared/workspace/references.ts");
const { savedQuestions } = await import("../src/client/learning/questionRules.ts");
const { isCorrect, validate } = await import("../src/client/labs/exercises/rules.ts");
const { effectiveGraph } = await import("../src/client/workspace/relations.ts");
const { linked } = await import("../src/shared/workspace/catalog.ts");
const { registrationLanguage } = await import("../src/shared/registration.ts");

test("All tutorial languages support editing, grading and archive export", () => {
  assert.equal(registrationLanguage("other"), "bg");
  for (const language of ["bg", "en", "ko"]) {
    const { entries, canvas } = tutorial(language, 100);
    const { history, ...record } = canvas;
    const data = archive.parse({
      workspace: entries,
      canvases: [{ ...record, ...history, canvas: crypto.randomUUID() }],
    });
    assert.equal(checkReferences(data.workspace, undefined, linkIndex(data.workspace)).invalid, false);
    const exercise = data.workspace.find((e) => e.type === "exercise");
    const questions = savedQuestions(exercise);
    assert.equal(questions.length, 3);
    for (const question of questions) {
      assert.ok(!validate(question));
      assert.ok(isCorrect(question, question.answer));
    }
  }
});

test("Tutorial is installed once, owner scoped, and respects edits and deletions", async (t) => {
  const db = await testDatabase(t);
  const read = async (owner) =>
    materialize(
      "",
      (
        await db.conn.query(
          "SELECT entry_key AS key,version,data FROM summit.workspace_entries WHERE owner=$1",
          [owner],
        )
      ).rows,
    );
  const start = () => initializeTutorial(db, "new", "en", true, "Alex");
  await Promise.all([start(), start()]);
  const { items, versions } = await read("new");
  const courses = items.filter((e) => e.kind === "course");
  const cards = items.filter((e) => e.kind === "card");
  const graph = items.find((e) => e.kind === "graph");
  const { labs } = linkIndex(items);
  assert.equal(courses.length, 1);
  assert.equal(courses[0].lessons.length, 1);
  assert.equal(courses[0].lessons[0].done, false);
  assert.equal(items.find((e) => e.kind === "profile").language, "en");
  assert.equal(labs.labs.length, 1);
  assert.equal(labs.topics.length, 1);
  assert.match(courses[0].lessons[0].description, /101₂/);
  assert.ok(labs.topics[0].created > 0);
  assert.equal(courses[0].createdAt, labs.topics[0].created);
  for (const item of cards) assert.equal(item.createdAt, labs.topics[0].created, item.name);
  assert.equal(labs.activities.length, 1);
  assert.equal(cards.filter((e) => e.type === "note").length, 1);
  const note = cards.find((e) => e.type === "note");
  const ref = courses[0].id + ":" + courses[0].lessons[0].id;
  assert.deepEqual(
    linked(effectiveGraph({ courses, cards, graph, labs, projects: [] }), ref).sort(),
    [note.id, labs.topics[0].id, "card-summit-practice"].sort(),
  );
  const sim = labs.activities.find((e) => e.type === "simulator");
  const getCanvas = (userId) =>
    handleLab(
      new Request("https://example.test/api/labs?card=" + sim.id),
      { userId, email: "a@example.test" },
      { DB: db },
    );
  assert.equal((await getCanvas("other")).status, 404);
  const state = await (await getCanvas("new")).json();
  assert.equal(state.items.length, 1);
  assert.match(state.active.versions[0].source, /aria-pressed/);
  const updated = { ...note, details: "My own observations" };
  assert.equal((await saveEntry(db, "new", note.id, versions[note.id], updated)).version, 2);
  const tree = [labs.labs[0], ...labs.topics, ...labs.activities];
  assert.ok(
    await removeLabTree(db, "new", tree[0].id, Object.fromEntries(tree.map((e) => [e.id, versions[e.id]]))),
  );
  assert.equal((await saveEntry(db, "new", tutorialId, versions[tutorialId], null)).version, 2);
  await start();
  const after = await read("new");
  assert.equal(
    after.items.some((e) => e.kind === "course" || e.kind === "topic"),
    false,
  );
  assert.equal(after.items.find((e) => e.id === note.id).details, updated.details);
});

test("Existing accounts retain default and customized paths and links, even with no previous saves", async (t) => {
  const db = await testDatabase(t);
  await initializeTutorial(db, "old", "bg", false, "");
  const existing = defaults("").find((e) => e.kind === "course");
  const mine = { ...existing, name: "My course", lessons: [{ ...existing.lessons[0], done: true }] };
  await saveEntry(db, "custom", mine.id, 0, mine);
  await initializeTutorial(db, "custom", "ko", false, "");
  for (const owner of ["old", "custom"]) {
    const { items } = materialize(
      "",
      (
        await db.conn.query(
          "SELECT entry_key AS key,version,data FROM summit.workspace_entries WHERE owner=$1",
          [owner],
        )
      ).rows,
    );
    assert.equal(items.filter((e) => e.kind === "course").length, 5);
    assert.deepEqual(
      items.find((e) => e.id === mine.id),
      owner === "old" ? existing : mine,
    );
    assert.ok(items.some((e) => e.id === "card-note"));
    assert.deepEqual(
      items.find((e) => e.kind === "graph"),
      defaults("").find((e) => e.kind === "graph"),
    );
  }
});
