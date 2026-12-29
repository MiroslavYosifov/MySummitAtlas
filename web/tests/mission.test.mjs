import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
const { journey } = await import("../src/client/tutorial/mars/index.ts");
const { simulationSource } = await import("../src/client/tutorial/mars/simulation.ts");
const { courseId, goalId, noteId, projectId, orbits } = await import("../src/client/tutorial/mars/records.ts");
const { available, isAt, neighbor, sourceStep, starting } = await import("../src/client/tutorial/progress.ts");
const { buildLabs } = await import("../src/shared/labs/labTree.ts");

const session = "00000000-0000-4000-8000-000000000000";
const run = (cards = [], courses = [], projects = []) => ({
  ctx: { cards, courses, projects, labs: buildLabs([], []) }, page: "home", detail: "", session,
});
const step = (id) => journey.steps.find((s) => s.id === id);

test("every mission text exists in the three languages", () => {
  const seen = [];
  (function walk(value) {
    if (!value || typeof value !== "object") return;
    if ("bg" in value) return void seen.push(value);
    for (const child of Object.values(value)) walk(child);
  })(journey);
  assert.ok(seen.length > 50);
  for (const { bg, en, ko } of seen) {
    assert.match(bg, /[а-яА-Я]/);
    assert.doesNotMatch(en + ko, /[а-яА-Я]/);
    assert.match(ko, /[가-힣]/);
  }
});

test("the simulation fits a canvas and uses no network", () => {
  for (const language of ["bg", "en", "ko"]) {
    const source = simulationSource(language);
    assert.ok(Buffer.byteLength(source) < 72_000);
    assert.doesNotMatch(source, /https?:\/\/|fetch\(|undefined/);
    if (language !== "bg") assert.doesNotMatch(source, /[а-яА-Я]/);
  }
});

test("steps are offered only while their records exist", () => {
  assert.equal(starting(journey).step, "goal");
  assert.notEqual(starting(journey).session, starting(journey).session);
  const empty = run();
  assert.equal(available(step("orbits"), empty), false);
  assert.equal(sourceStep(journey, "orbits", empty)?.id, "course");
  // A lab needs the path first. A project does not depend on the skipped note.
  assert.equal(sourceStep(journey, "launch", empty)?.id, "course");
  assert.equal(sourceStep(journey, "roadmap", empty)?.id, "project");
  // Without a path or a lab the next possible step is the note.
  assert.equal(neighbor(journey, "course", 1, empty)?.id, "note");
  assert.equal(neighbor(journey, "project", 1, empty), undefined);
  const path = { id: courseId(session), lessons: [{ id: orbits, done: false }] };
  assert.equal(neighbor(journey, "course", 1, run([], [path]))?.id, "orbits");
  assert.equal(neighbor(journey, "goal", -1, empty), undefined);
  assert.equal(isAt({ ...empty, page: "labs", detail: "a~b" }, { page: "labs", detail: "a" }), true);
  assert.equal(isAt({ ...empty, page: "labs", detail: "ab" }, { page: "labs", detail: "a" }), false);
});

test("the final map lists only the records of this session", () => {
  const mine = { id: "card-mine", type: "goal", name: "Mine" };
  const goal = { id: goalId(session), type: "goal", name: "Mission to Mars" };
  const note = { id: noteId("11111111-1111-4111-8111-111111111111"), type: "note", name: "Older" };
  const ids = (r) => journey.records(r.ctx, session).map((x) => x.id);
  assert.deepEqual(ids(run([mine, note])), []);
  assert.deepEqual(ids(run([mine, goal, note], [], [{ id: projectId(session), name: "Plan" }])), [goal.id, projectId(session)]);
});
