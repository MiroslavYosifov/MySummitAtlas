import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./postgres.mjs";
const { initializeTutorial, ensureTutorial, retirePredefinedLabs } = await import("../src/server/workspace/initialize-tutorial.ts");
const { tutorialId, tutorial, tutorialReleaseMarker, retiredTutorialIds } = await import("../src/server/workspace/tutorial.ts");
const { handleLab } = await import("../src/server/labs/handler.ts");
const { card } = await import("../src/shared/workspace/catalog.ts");
const { archive } = await import("../src/server/recovery/archive.ts");
const { saveEntry, removeLabTree } = await import("../src/server/workspace/service.ts");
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
    const { entries, canvases } = tutorial(language, 100);
    assert.equal(canvases.length, 1);
    const data = archive.parse({
      workspace: entries,
      canvases: canvases.map(({ history, ...record }) => ({
        ...record,
        ...history,
        canvas: crypto.randomUUID(),
      })),
    });
    assert.equal(checkReferences(data.workspace, undefined, linkIndex(data.workspace)).invalid, false);
    const exercises = data.workspace.filter((e) => e.type === "exercise");
    assert.equal(exercises.length, 1);
    for (const exercise of exercises) {
      const questions = savedQuestions(exercise);
      assert.equal(questions.length, 3);
      for (const question of questions) {
        assert.ok(!validate(question));
        assert.ok(isCorrect(question, question.answer));
      }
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
  const start = () => initializeTutorial(db, "new", "bg", true, "Alex");
  await Promise.all([start(), start()]);
  const { items, versions } = await read("new");
  const courses = items.filter((e) => e.kind === "course");
  const cards = items.filter((e) => e.kind === "card");
  const graph = items.find((e) => e.kind === "graph");
  const { labs } = linkIndex(items);
  assert.equal(courses.length, 1);
  const starter = items.filter((e) => e.id.includes("-summit-"));
  assert.doesNotMatch(JSON.stringify(starter), /[а-яА-Я가-힣]/);
  const records = (await db.conn.query("SELECT data FROM lab_canvases WHERE owner='new'")).rows;
  assert.equal(records.length, 1);
  for (const row of records) assert.doesNotMatch(row.data, /[а-яА-Я가-힣]/);
  assert.equal(courses[0].lessons.length, 3);
  assert.equal(courses[0].lessons[0].done, false);
  assert.equal(items.find((e) => e.kind === "profile").language, "bg");
  assert.equal(versions[tutorialReleaseMarker], 1);
  assert.equal(labs.labs.length, 1);
  assert.equal(labs.topics.length, 1);
  assert.equal(items.find((e) => e.kind === "profile").order.courses[0], tutorialId);
  assert.equal(courses[0].name, "Inside and Outside an Octopus");
  assert.ok(labs.topics[0].created > 0);
  assert.equal(courses[0].createdAt, labs.topics[0].created);
  for (const item of cards) assert.equal(item.createdAt, labs.topics[0].created, item.name);
  assert.equal(labs.activities.length, 1);
  assert.equal(cards.filter((e) => e.type === "note").length, 1);
  const note = cards.find((e) => e.id === "card-summit-octopus-anatomy-note");
  const graphView = effectiveGraph({ courses, cards, graph, labs, projects: [] });
  for (const course of courses) {
    const ref = course.id + ":intro";
    const topic = labs.topics.find((e) => e.lessonRef === ref);
    const practice = cards.find((e) => e.type === "exercise" && e.lessonRef === ref);
    assert.deepEqual(
      linked(graphView, ref).sort(),
      [topic.id, practice.id, cards.find((e) => e.type === "note" && e.lessonRef === ref).id].sort(),
    );
    assert.equal(labs.items(topic.id).length, 1);
    assert.ok(linked(graphView, topic.id).includes(practice.id));
  }
  const sim = labs.activities.find((e) => e.id === "card-summit-octopus-anatomy");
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
    after.items.some((e) => e.id === tutorialId || e.kind === "topic"),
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
    assert.equal(items.filter((e) => e.kind === "course").length, 4);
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


test("Existing accounts receive the English octopus tutorial once and retire old starters", async (t) => {
  const db = await testDatabase(t);
  const old = { ...defaults("").find((e) => e.kind === "course"), id: retiredTutorialIds[1], name: "My edited old tutorial" };
  await saveEntry(db, "existing", old.id, 0, old);
  await ensureTutorial(db, "existing");
  await ensureTutorial(db, "existing");
  const rows = (await db.conn.query("SELECT entry_key AS key,version,data FROM summit.workspace_entries WHERE owner='existing'")).rows;
  const { items, versions } = materialize("", rows);
  assert.equal(versions[tutorialReleaseMarker], 1);
  assert.equal(versions[old.id], 2);
  assert.equal(items.some((entry) => entry.id === old.id), false);
  assert.equal(items.find((entry) => entry.id === tutorialId)?.name, "Inside and Outside an Octopus");
  assert.equal((await db.conn.query("SELECT count(*)::int AS n FROM summit.lab_canvases WHERE owner='existing'")).rows[0].n, 1);
  assert.equal((await db.conn.query("SELECT count(*)::int AS n FROM summit.workspace_recovery WHERE owner='existing' AND ref=$1", [old.id])).rows[0].n, 1);
  assert.equal(items.some((entry) => entry.id === "card-note"), true);
});

test("Existing accounts keep only the octopus lab, their own labs and their own canvases", async (t) => {
  const db = await testDatabase(t);
  const read = async (owner) =>
    materialize("", (await db.conn.query(
      "SELECT entry_key AS key,version,data FROM summit.workspace_entries WHERE owner=$1", [owner])).rows);
  const canvas = (owner, id) => db.conn.query(
    "INSERT INTO summit.lab_canvases (owner,card,canvas,title,data,revision,updated) VALUES ($1,$2,$3,'Mine','{\"versions\":[],\"turns\":[]}',1,1)",
    [owner, id, crypto.randomUUID()]);
  const topic = { kind: "topic", id: "topic-summit-bits", labId: "lab-unfiled", name: "Binary", details: "", created: 5 };
  const mine = { kind: "topic", id: "topic-mine", labId: "lab-unfiled", name: "Mine", details: "", created: 6 };
  const sim = { ...card("card-summit-switches", "simulator", "Switches"), topicId: topic.id };
  for (const entry of [topic, mine, sim, { ...card("card-mine", "simulator", "Own"), topicId: mine.id }])
    assert.equal((await saveEntry(db, "plain", entry.id, 0, entry)).version, 1);
  await canvas("plain", sim.id);
  await canvas("busy", "card-gates");
  for (const owner of ["plain", "busy"]) {
    await ensureTutorial(db, owner);
    await retirePredefinedLabs(db, owner);
  }
  const octopus = "card-summit-octopus-anatomy";
  const activities = async (owner) => linkIndex((await read(owner)).items).labs.activities.map((c) => c.id).sort();
  assert.deepEqual(await activities("plain"), ["card-mine", octopus]);
  assert.deepEqual(await activities("busy"), ["card-gates", octopus]);
  const topics = linkIndex((await read("plain")).items).labs.topics.map((x) => x.id).sort();
  assert.deepEqual(topics, ["topic-mine", "topic-" + octopus.slice(5)]);
  const trash = await db.conn.query(
    "SELECT ref FROM summit.workspace_recovery WHERE owner='plain' AND ref IN ('card-gates','card-bits','card-summit-switches','topic-summit-bits')");
  assert.equal(trash.rows.length, 4);
  // A lab restored from the trash stays.
  const { versions } = await read("plain");
  for (const entry of [topic, sim])
    assert.equal((await saveEntry(db, "plain", entry.id, versions[entry.id], entry)).version, 3);
  await retirePredefinedLabs(db, "plain");
  assert.ok((await activities("plain")).includes(sim.id));
});
