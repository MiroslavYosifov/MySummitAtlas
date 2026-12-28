import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./postgres.mjs";
const entries = await import("../src/server/workspace/repository.ts");
const recovery = await import("../src/server/recovery/repository.ts");
const usage = await import("../src/server/ai/usage-repository.ts");
const { findChangedPlan } = await import("../src/server/plan/repository.ts");
const { savePlan, readPlan } = await import("../src/server/plan/service.ts");
const { saveEntry } = await import("../src/server/workspace/service.ts");
const { upgradeWorkspace } = await import("../src/server/workspace/upgrades.ts");
const { predefinedLabsMarker, tutorialReleaseMarker } = await import("../src/server/workspace/tutorial.ts");
const { card } = await import("../src/shared/workspace/catalog.ts");
const { emptyPlan } = await import("../src/shared/plan/model.ts");

test("Sync returns only records and plans the browser does not have yet", async (t) => {
  const db = await testDatabase(t);
  await saveEntry(db, "one", "card-a", 0, card("card-a", "note", "A"));
  await saveEntry(db, "one", "card-b", 0, card("card-b", "note", "B"));
  await saveEntry(db, "one", "card-b", 1, null);
  await saveEntry(db, "two", "card-c", 0, card("card-c", "note", "C"));
  const changed = async (versions) =>
    (await entries.listChangedEntries(db, "one", versions)).map(({ key, version, data }) => [key, version, !!data]);
  assert.deepEqual((await changed({})).sort(), [["card-a", 1, true], ["card-b", 2, false]]);
  assert.deepEqual(await changed({ "card-a": 1, "card-b": 1 }), [["card-b", 2, false]]);
  assert.deepEqual(await changed({ "card-a": 1, "card-b": 2 }), []);

  assert.equal(await findChangedPlan(db, "one", 0), undefined);
  assert.equal((await readPlan(db, "one")).revision, 0);
  await savePlan(db, "one", 0, emptyPlan());
  assert.equal((await findChangedPlan(db, "one", 0)).revision, 1);
  assert.equal(await findChangedPlan(db, "one", 1), undefined);
});

test("Trash, earlier versions and drafts belong to one owner", async (t) => {
  const db = await testDatabase(t);
  for (let i = 0; i < 24; i++) await saveEntry(db, "one", "card-a", i, card("card-a", "note", "Name " + i));
  const versions = await recovery.listMemories(db, "one", "card-a");
  assert.equal(versions.length, 20);
  await saveEntry(db, "one", "card-a", 24, null);
  const [trash, ...rest] = await recovery.listMemories(db, "one", null);
  assert.equal(rest.length, 0);
  assert.equal((await recovery.findMemory(db, "one", trash.id)).name, "Name 23");
  assert.equal(await recovery.findMemory(db, "two", trash.id), null);
  await recovery.forgetMemory(db, "two", trash.id);
  assert.equal((await recovery.listMemories(db, "one", null)).length, 1);
  await recovery.forgetMemory(db, "one", trash.id);
  assert.equal((await recovery.listMemories(db, "one", null)).length, 0);

  await recovery.putDraft(db, "one", "draft-a", { text: "first" });
  await recovery.putDraft(db, "one", "draft-a", { text: "second" });
  assert.deepEqual(await recovery.findMemory(db, "one", "draft-a"), { text: "second" });
});

test("Account upgrades run once and keep later changes", async (t) => {
  const db = await testDatabase(t);
  const first = await upgradeWorkspace(db, "one", await entries.listEntries(db, "one"));
  const keys = first.map((row) => row.key);
  assert.ok(keys.includes(tutorialReleaseMarker) && keys.includes(predefinedLabsMarker));
  const stamp = await recovery.stamp(db, "one");
  await Promise.all([upgradeWorkspace(db, "one", []), upgradeWorkspace(db, "one", first)]);
  assert.equal(await recovery.stamp(db, "one"), stamp);
});

test("AI cost is reserved within the limit, one request at a time", async (t) => {
  const db = await testDatabase(t);
  const hold = (request) => ({ owner: "one", month: "2026-12", request });
  const now = Date.now();
  const reserve = (request, cost, at = now) =>
    usage.reserveCost(db, hold(request), { cost, limit: 100, now: at });
  assert.equal(await reserve("a", 101), false);
  assert.equal(await reserve("a", 60), true);
  assert.equal(await usage.hasPendingRequest(db, "one", now), true);
  assert.equal(await usage.hasPendingRequest(db, "two", now), false);
  assert.equal(await reserve("b", 10), false);
  await usage.settleCost(db, hold("a"), 5);
  assert.equal(await reserve("a", 10), false);
  assert.equal(await reserve("b", 90), true);
  // An unknown outcome keeps the whole reservation.
  await usage.settleCost(db, hold("b"), null);
  assert.deepEqual(await usage.monthTotals(db, "one", "2026-12"), { spent: 5, held: 90 });
  assert.equal(await reserve("c", 6), false);
});
