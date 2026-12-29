import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";

const { actions, resourceHandlers } = await import("../src/client/resources/handlers.ts");
const { newLab, newTopic } = await import("../src/shared/labs/labTree.ts");
const { card } = await import("../src/shared/workspace/catalog.ts");
const { simID } = await import("../src/shared/workspace/model.ts");

const folder = { ...newLab(), created: 1 };
const context = (more = {}) => ({ prefs: {}, labs: { labs: [folder] }, api: {}, ...more });
const available = (item, ctx = context(), options = {}) => {
  const handlers = resourceHandlers(ctx, item, { share() {}, ...options });
  return Object.keys(actions).filter((action) => handlers[action]);
};
const project = { id: "p", kind: "project", name: "P" };

test("resource menus offer only the actions each type supports", () => {
  assert.deepEqual(available(project), ["edit", "pin", "share", "focus", "link", "task", "note", "lab", "delete"]);
  assert.deepEqual(available({ id: "c", kind: "course" }), ["edit", "pin", "focus", "link", "delete"]);
  assert.deepEqual(available(folder), ["edit", "link", "delete"]);
  assert.deepEqual(available(card("card-n", "note")), ["edit", "pin", "link", "move", "delete"]);
  assert.deepEqual(available(card("card-b", "book")), ["edit", "pin", "link", "note", "move", "delete"]);
  assert.ok(available(card("card-g", "goal")).includes("focus"));
  assert.ok(!available({ ...project, archived: true }).includes("task"));
  assert.ok(!available({ ...project, id: simID }).includes("delete"));

  const topic = newTopic(folder.id);
  assert.ok(available(topic).includes("move"));
  assert.ok(!available({ ...topic, created: 0 }).includes("move"));
  assert.ok(!available(card("card-g", "goal")).includes("move"));
});

test("pinning keeps the record and stores the built-in project in preferences", () => {
  const saved = [];
  const ctx = context({ prefs: { focus: [] }, api: { store: (value) => saved.push(value) } });
  const options = { share() {} };
  resourceHandlers(ctx, project, options).pin();
  const pinned = { ...project, pin: true };
  assert.ok(available(pinned).includes("unpin") && !available(pinned).includes("pin"));
  resourceHandlers(ctx, pinned, options).unpin();
  resourceHandlers(ctx, { ...project, id: simID }, options).pin();
  assert.deepEqual(saved, [pinned, { ...project, pin: false }, { focus: [], simPin: true }]);
});

test("deleting leaves the page only when it starts from a detail page", () => {
  const opened = [];
  const ctx = context({ open: (modal) => opened.push(modal.removing) });
  for (const detail of [false, true]) resourceHandlers(ctx, project, { detail, share() {} }).delete();
  assert.deepEqual(opened, ["stay", "leave"]);
});
