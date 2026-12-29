import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
const { defaults, materialize, homeBlocks, homeLayoutFor } = await import("../src/shared/workspace/model.ts");
const { card, linked, visibleSpaces } = await import("../src/shared/workspace/catalog.ts");
const { buildLabs, newTopic, looseLab } = await import("../src/shared/labs/labTree.ts");
const { toggleLesson, lessonTree, removeLesson } = await import("../src/shared/workspace/lessonTree.ts");
const { studyLocation, keyFor, topicNeighbors } = await import("../src/shared/domain/lessons.ts");
const { requestSchema } = await import("../src/shared/contracts/workspace.ts");
const { effectiveGraph, withLinks } = await import("../src/client/core/relations.ts");
const { workspaceReturnTo } = await import("../src/shared/routes.ts");

test("profile persists layout, focus and project sections without changing navigation routes", () => {
  const p = defaults("").find((x) => x.kind === "profile");
  assert.deepEqual(visibleSpaces, ["learning", "labs", "knowledge", "engineering", "personal"]);
  assert.deepEqual(homeBlocks, ["hero", "tasks", "focus", "labs", "agenda", "favorites"]);
  assert.deepEqual(homeLayoutFor(p), ["hero", "tasks", "focus", "labs", "agenda", "favorites"]);
  const entry = {
    ...p,
    focus: ["project-sim", "course-one:l1", "topic-x"],
    homeLayout: ["focus"],
    projectTabs: { "project-sim": { documentation: true, decisions: false } },
  };
  function validate(change) {
    return requestSchema.safeParse({ entry: { ...entry, ...change }, key: p.id, version: 0 });
  }
  assert.deepEqual(validate({}).data.entry, entry);
  assert.deepEqual(homeLayoutFor(entry), ["focus", "labs"]);
  assert.deepEqual(homeLayoutFor({ ...entry, hideLabs: true }), entry.homeLayout);
  assert.deepEqual(homeLayoutFor({ ...entry, homeLayout: ["labs", "focus"] }), ["labs", "focus"]);
  assert.deepEqual(homeLayoutFor({ ...entry, homeLayout: ["hero", "tasks"] }), ["hero", "tasks", "focus", "labs"]);
  assert.equal(validate({ librarySize: "small", hideLabs: true }).data.entry.librarySize, "small");
  assert.equal(validate({ librarySize: "invalid" }).success, false);
  assert.deepEqual(validate({ homeLayout: ["focus", "recent", "progress"] }).data.entry, entry);
  assert.deepEqual(validate({ homeLayout: ["hero", "focus", "tasks", "saved", "labs"] }).data.entry.homeLayout,
    ["hero", "tasks", "focus", "labs"]);
  assert.deepEqual(homeLayoutFor({ ...p, homeLayout: ["saved", "favorites"], hideLabs: true }), ["focus", "favorites"]);
  assert.deepEqual(homeLayoutFor({ ...p, homeLayout: [], hideLabs: true }), ["focus"]);
  const older = ["hero", "focus", "labs", "tasks", "progress", "favorites"];
  const expected = ["hero", "tasks", "focus", "labs", "favorites"];
  assert.deepEqual(homeLayoutFor({ ...p, homeLayout: older }), expected);
  assert.deepEqual(validate({ homeLayout: older }).data.entry.homeLayout, expected);
  assert.deepEqual(homeLayoutFor({ ...p, homeLayout: [...expected, "progress"] }), expected);
  assert.equal(validate({ focus: [...entry.focus, "card-x"] }).success, false);
  assert.equal(validate({ homeLayout: ["focus", "focus"] }).success, false);
  assert.equal(validate({ focus: ["topic-x", "topic-x"] }).success, false);
});

test("clean defaults and legacy progress coexist, including checked parents with unfinished children", () => {
  const lessons = (old) =>
    materialize("", [], old)
      .items.filter((x) => x.kind === "course")
      .flatMap((x) => x.lessons);
  assert.ok(lessons(true).some((l) => l.done));
  assert.ok(lessons(false).every((l) => !l.done));
  const items = [
    { id: "a", done: true },
    { id: "b", parentId: "a", done: false },
  ];
  assert.equal(lessonTree(items).stats.percent, 100);
  assert.equal(lessonTree(items).next, undefined);
  // A subtopic changes neither the count nor the progress, but it is the next thing to open.
  const path = [{ id: "a", done: true }, { id: "b", done: false }];
  const grown = [...path, { id: "c", parentId: "b", done: false }];
  assert.deepEqual(lessonTree(grown).stats, lessonTree(path).stats);
  assert.equal(lessonTree(path).next.id, "b");
  assert.equal(lessonTree(grown).next.id, "c");
  assert.equal(toggleLesson(items, "a")[0].done, false);
  assert.equal(toggleLesson([{ ...items[0], done: false }, items[1]], "b")[0].done, false);
});

test("many-to-many links, legacy detach, deletion and filters from both sides", () => {
  const course = defaults("").find((x) => x.kind === "course");
  const [first, second] = course.lessons;
  const a = keyFor(course, first),
    b = keyFor(course, second);
  const lab = newTopic(looseLab, "Lab", a);
  const url = "/#labs/" + lab.id + "~overview";
  assert.equal(workspaceReturnTo(url), url);
  const note = { ...card("card-notes", "note", "Notes"), lessonRef: a };
  const book = card("card-book", "book", "Book");
  const ctx = {
    courses: [course],
    cards: [book, note],
    labs: buildLabs([lab], []),
    apps: [],
    boards: [],
    tasks: [],
    projects: [{ id: "project-a" }, { id: "project-b" }],
    graph: { id: "graph-links", kind: "graph", pairs: [] },
  };
  const links = (id) => linked(effectiveGraph(ctx), id);
  function save(id, ids) {
    const entry = withLinks(ctx, id, ids);
    ctx.graph = requestSchema.parse({ key: entry.id, version: 0, entry }).entry;
  }
  assert.deepEqual(links(lab.id), [a]);
  save(lab.id, [b, "project-a", "project-b"]);
  assert.deepEqual(links(a), [note.id]);
  assert.ok(links(b).includes(lab.id));
  save(a, [lab.id, book.id]);
  assert.deepEqual(links(note.id), []);
  assert.ok(links(a).includes(book.id));
  save(note.id, [b]);
  assert.equal(
    studyLocation([course], ctx.cards, [course.id, second.id, note.id].join("~"), effectiveGraph(ctx)).note,
    note,
  );
  assert.equal(
    studyLocation([course], ctx.cards, [course.id, first.id, note.id].join("~"), effectiveGraph(ctx)).note,
    undefined,
  );
  ctx.courses = [{ ...course, lessons: removeLesson(course.lessons, first) }];
  ctx.projects.shift();
  assert.deepEqual(links(lab.id), [b, "project-b"]);
  assert.deepEqual(links(book.id), []);
  assert.equal(ctx.labs.topics.length, 1);
  assert.equal(ctx.cards.length, 2);
});

test("topic navigation continues past subtopics listed in the document", () => {
  const parent = { id: "p", name: "Transactions", done: true };
  const topic = { id: "t", parentId: "p", name: "Isolation", done: false };
  const child = { id: "c", parentId: "t", name: "Levels", done: false };
  const last = { id: "end", name: "Retries", done: false };
  const tree = lessonTree([parent, topic, child, last]);
  assert.deepEqual(topicNeighbors(tree, topic), { previous: parent, next: last });
  assert.equal(topicNeighbors(tree, parent).previous, undefined);
  assert.equal(topicNeighbors(tree, last).next, undefined);
});

test("an exercise can be opened in Learning Path and unlinked from its legacy lab independently", () => {
  const course = defaults("").find(x => x.kind === "course");
  const lesson = course.lessons[0];
  const ref = keyFor(course, lesson);
  const lab = newTopic(looseLab, "Lab", ref);
  const exercise = { ...card("card-review", "exercise", "Review"), topicId: lab.id, lessonRef: ref };
  const ctx = {
    courses: [course], projects: [], cards: [exercise], labs: buildLabs([lab], [exercise]),
    graph: { id: "graph-links", kind: "graph", pairs: [] },
  };
  assert.deepEqual(new Set(linked(effectiveGraph(ctx), lab.id)), new Set([ref, exercise.id]));
  ctx.graph = withLinks(ctx, lab.id, [ref]);
  const graph = effectiveGraph(ctx);
  assert.deepEqual(linked(graph, lab.id), [ref]);
  assert.deepEqual(linked(graph, exercise.id), [ref]);
  const route = [course.id, lesson.id, exercise.id].join("~");
  assert.equal(studyLocation([course], ctx.cards, route, graph).note, exercise);
});
