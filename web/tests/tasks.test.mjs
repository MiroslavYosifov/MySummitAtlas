import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
const { changeTask, finishesRepeating, moveTasks, nextDate } = await import("../src/shared/domain/tasks.ts");
const { emptyPlan, emptyTask } = await import("../src/shared/plan/model.ts");

const todo = (id, fields = {}) => ({
  id, title: "Task " + id, summary: "", status: "To do", priority: "Medium", date: "", ...fields,
});
const project = (todos) => ({ kind: "project", id: "project-a", name: "A", todos });
const records = (todos, tasks = []) => ({
  plan: { ...emptyPlan(), nextTask: 10, tasks },
  projects: [project(todos)],
});
const own = (task) => ({ ...task, project: "project-a" });
const sim = (task) => ({ ...task, id: String(task.id), project: "project-sim" });

test("A new task goes first and an edited one keeps its place", () => {
  const state = records([todo("a"), todo("b")]);
  const added = changeTask(state, own(todo("")));
  assert.equal(added.entry.todos.length, 3);
  assert.match(added.entry.todos[0].id, /^item-/);
  const edited = changeTask(state, own(todo("b", { title: "New" })));
  assert.deepEqual(edited.entry.todos.map((t) => t.title), ["Task a", "New"]);
  assert.equal("project" in edited.entry.todos[1], false);
  assert.deepEqual(changeTask(state, own(todo("a")), true).entry.todos.map((t) => t.id), ["b"]);
  assert.equal(state.projects[0].todos.length, 2);
});

test("A task waits for the one it depends on", () => {
  const state = records([todo("a"), todo("b", { depends: "a" })]);
  const done = own(todo("b", { depends: "a", status: "Done" }));
  assert.deepEqual(changeTask(state, done), { problem: "blocked", by: "Task a" });
  assert.ok("entry" in changeTask(state, done, true), "a waiting task can be deleted");
  state.projects[0].todos[0].status = "Done";
  assert.ok("entry" in changeTask(state, done));
});

test("Finishing a repeating task adds the next one once", () => {
  const repeating = todo("a", { repeat: "weekly", date: "2026-03-02", steps: [{ text: "s", done: true }] });
  const { entry } = changeTask(records([repeating]), own({ ...repeating, status: "Done" }));
  const [next, finished] = entry.todos;
  assert.equal(next.date, "2026-03-09");
  assert.equal(next.status, "To do");
  assert.equal(next.repeat, "weekly");
  assert.deepEqual(next.steps, [{ text: "s", done: false }]);
  assert.equal(finished.repeat, undefined);
  assert.equal(finished.steps[0].done, true);
  const again = changeTask(records([{ ...repeating, status: "Done" }]), own({ ...repeating, status: "Done" }));
  assert.equal(again.entry.todos.length, 1);
});

test("Tasks of the Simulation Editor keep their numbers", () => {
  const task = { ...emptyTask(3, "To do", 0), title: "Three", notes: "kept", repeat: "daily", date: "2026-01-31" };
  const state = records([], [task]);
  const added = changeTask(state, sim({ ...todo(""), title: "New" }));
  assert.equal(added.plan.tasks[0].id, 10);
  assert.equal(added.plan.nextTask, 11);
  const { notes, ...form } = task;
  const finished = changeTask(state, sim({ ...form, status: "Done" }));
  assert.deepEqual(finished.plan.tasks.map((t) => [t.id, t.status, t.notes]), [[10, "To do", notes], [3, "Done", notes]]);
  assert.equal(finished.plan.tasks[0].date, "2026-02-01");
  const edited = changeTask(state, sim({ ...form, title: "Other" }));
  assert.equal(edited.plan.nextTask, 10);
  assert.deepEqual(changeTask(state, sim({ ...form, id: 7 })), { problem: "missing_task" });
  assert.deepEqual(changeTask(state, sim(form), true).plan.tasks, []);
});

test("Several tasks move together when nothing outside the group blocks them", () => {
  const state = records([todo("a"), todo("b", { depends: "a" }), todo("c")]);
  assert.deepEqual(moveTasks(state, "project-a", new Set(["b"]), "Done"), { problem: "blocked_together" });
  const { entry } = moveTasks(state, "project-a", new Set(["a", "b"]), "Done");
  assert.deepEqual(entry.todos.map((t) => t.status), ["Done", "Done", "To do"]);
  assert.deepEqual(moveTasks(state, "project-x", new Set(["a"]), "Done"), { problem: "missing_project" });
  const plan = records([], [emptyTask(3, "To do", 0), emptyTask(4, "To do", 0)]);
  assert.deepEqual(moveTasks(plan, "project-sim", new Set(["4"]), "Done").plan.tasks.map((t) => t.status), ["To do", "Done"]);
  assert.equal(finishesRepeating([own(todo("a", { repeat: "daily" }))], "Done"), true);
  assert.equal(finishesRepeating([own(todo("a", { repeat: "daily" }))], "In progress"), false);
});

test("Without a date a task repeats from today", () => {
  assert.equal(nextDate("", "daily", new Date(2026, 11, 31, 23, 30)), "2027-01-01");
});
