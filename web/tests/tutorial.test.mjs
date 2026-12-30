import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./postgres.mjs";
import { installOctopus } from "./octopus.mjs";
const { initializeTutorial, ensureTutorial, retirePredefinedLabs } = await import("../src/server/workspace/initialize-tutorial.ts");
const { tutorialReleaseMarker, predefinedLabsMarker, retiredTutorialIds } = await import("../src/server/workspace/tutorial.ts");
const { card } = await import("../src/shared/workspace/catalog.ts");
const { saveEntry } = await import("../src/server/workspace/service.ts");
const { materialize, defaults } = await import("../src/shared/workspace/model.ts");
const { linkIndex } = await import("../src/shared/workspace/references.ts");
const { registrationLanguage } = await import("../src/shared/registration.ts");

test("A new account starts with one short path and without an introduction that opens by itself, once and only for its owner", async (t) => {
  assert.equal(registrationLanguage("other"), "bg");
  const db = await testDatabase(t);
  const read = async (owner) =>
    materialize("Alex", (await db.conn.query(
      "SELECT entry_key AS key,version,data FROM summit.workspace_entries WHERE owner=$1", [owner])).rows);
  const start = () => initializeTutorial(db, "new", "ko", true, "Alex");
  await Promise.all([start(), start()]);
  const { items, versions } = await read("new");
  assert.deepEqual(items.map((e) => e.kind).sort(), ["course", "graph", "profile"]);
  assert.deepEqual(items.find((e) => e.kind === "graph").pairs, []);
  const path = items.find((e) => e.kind === "course");
  assert.equal(path.name, "첫걸음");
  assert.ok(path.lessons.length > 2 && path.lessons.every((l) => !l.done && l.description));
  const profile = items.find((e) => e.kind === "profile");
  assert.equal(profile.language, "ko");
  assert.equal(profile.tutorial, undefined);
  assert.equal(versions[tutorialReleaseMarker], 1);
  assert.equal(versions[predefinedLabsMarker], 1);
  assert.equal((await db.conn.query("SELECT count(*)::int AS n FROM summit.lab_canvases")).rows[0].n, 0);
  assert.equal((await db.conn.query("SELECT count(*)::int AS n FROM summit.workspace_entries WHERE owner<>'new'")).rows[0].n, 0);
  // Later sign-ins keep the profile.
  const skipped = { ...profile, tutorial: { id: "mission-to-mars", version: 1, status: "skipped" } };
  assert.equal((await saveEntry(db, "new", profile.id, versions[profile.id], skipped)).version, 2);
  await start();
  assert.equal((await read("new")).items.find((e) => e.kind === "profile").tutorial.status, "skipped");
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


test("Existing accounts retire old starters once and receive no new tutorial", async (t) => {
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
  assert.equal(items.some((entry) => entry.id.includes("octopus")), false);
  assert.equal((await db.conn.query("SELECT count(*)::int AS n FROM summit.lab_canvases WHERE owner='existing'")).rows[0].n, 0);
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
    await installOctopus(db, owner);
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
