import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const { markdownPreview } = await import("../src/client/ui/markdownPreview.ts");
const { CourseRoute } = await import("../src/client/learning/CourseRoute.tsx");
const { WorkspaceSignIn } = await import("../src/client/auth/WorkspaceSignIn.tsx");
const render = (component, props) => renderToStaticMarkup(createElement(component, props));

test("summaries retain text, links and numbers without Markdown or question markers", () => {
  const text =
    "## Bits\n**0** and **1**\n| 4 | 2 | 1 |\n| :--- | --- | ---: |\n?? Which bit?\n[See notes](https://example.org)";
  assert.equal(markdownPreview(text), "Bits 0 and 1 4 · 2 · 1 Which bit? See notes");
  assert.equal(markdownPreview("0123456789", 5), "0123…");
  assert.equal(markdownPreview(undefined), "");
});

test("learning trail follows actual progress and opens the first incomplete topic on long paths", () => {
  const view = (lessons) => render(CourseRoute, { course: { kind: "course", name: "Course", tone: "teal", symbol: "book", lessons } });
  const lessons = Array.from({ length: 500 }, (_, i) => ({
    id: String(i),
    name: "Step " + (i + 1),
    done: i !== 498,
  }));
  const html = view(lessons);
  assert.match(html, /Step 499/);
  assert.match(html, /99%/);
  assert.match(html, /data-started="true"/);
  assert.match(view([]), /Добави първата си тема/);
  assert.match(view([lessons[498]]), /data-started="false"/);
  const completed = view([lessons[0]]);
  assert.match(completed, /100%/);
  assert.match(completed, /Завършена пътека/);
  const partial = view([lessons[0], lessons[498]]);
  assert.match(partial, /50%/);
  assert.equal(partial.match(/class="climbed"/g).length, 1);
  assert.match(partial, /course-track/);
  assert.match(partial, /course-position/);
  assert.match(partial, /Step 499/);
});

test("adding a topic stays accessible when the mobile lesson list is collapsed", async () => {
  const { Learning } = await import("../src/client/learning/Learning.tsx");
  const { buildLabs } = await import("../src/shared/labs/labTree.ts");
  const course = {
    id: "course-many",
    kind: "course",
    name: "Course",
    tone: "teal",
    lessons: Array.from({ length: 18 }, (_, i) => ({ id: "topic-" + i, name: "Step " + i, done: false })),
  };
  const ctx = {
    courses: [course],
    cards: [],
    projects: [],
    tasks: [],
    boards: [],
    apps: [],
    prefs: {},
    labs: buildLabs([], []),
    graph: { pairs: [] },
    api: { saving: false },
  };
  const html = render(Learning, { ctx, study: { course, lesson: course.lessons[12] } });
  const [controls, list] = html.split('id="study-topics"');
  assert.match(controls, /study-start-topic/);
  assert.match(controls, /aria-expanded="false"/);
  assert.match(list, /data-open="false"/);
  assert.match(list, /Step 17/);
  assert.doesNotMatch(list, /study-start-topic/);
});

test("project cards fill their trail from completed tasks and keep project actions", async () => {
  const { Projects } = await import("../src/client/projects/Projects.tsx");
  const project = {
    id: "project-one",
    name: "One",
    tone: "teal",
    archived: false,
    createdAt: Date.UTC(2026, 11, 25),
    date: "2027-01-03",
    todos: [{ status: "Done" }, { status: "In progress" }, { status: "Done" }, { status: "Done" }],
  };
  const show = (p) => render(Projects, { ctx: { projects: [p] } });
  const html = show(project);
  assert.match(html, /75%/);
  assert.match(html, /3 от 4 задачи/);
  assert.match(html, /<rect width="300"/);
  assert.match(html, /2026-12-25/);
  assert.match(html, /Срок до/);
  assert.match(html, /Сподели/);
  assert.match(html, /Опции/);
  assert.match(show({ ...project, todos: [] }), /data-started="false"/);
});

test("recovery requires a verified session before showing new password fields", () => {
  assert.match(render(WorkspaceSignIn, {}), /Забравена парола/);
  const request = render(WorkspaceSignIn, { recovery: "request" });
  assert.match(request, /action="\/auth\/password"/);
  assert.doesNotMatch(request, /type="password"/);
  assert.doesNotMatch(render(WorkspaceSignIn, { recovery: "update" }), /type="password"/);
  const update = render(WorkspaceSignIn, { recovery: "update", reset: true });
  assert.match(update, /name="confirmPassword"/);
  assert.doesNotMatch(update, /type="email"/);
  assert.match(render(WorkspaceSignIn, { registration: "form" }), /action="\/auth\/sign-up"/);
});

test("home starts with the octopus then opens the most recently created lab", async () => {
  const { LabSpotlight } = await import("../src/client/workspace/LabSpotlight.tsx");
  const { tutorial } = await import("../src/server/workspace/tutorial.ts");
  const { buildLabs, newTopic } = await import("../src/shared/labs/labTree.ts");
  const { entries } = tutorial("bg", 100);
  const folder = entries.find((e) => e.kind === "lab");
  const home = (extra = []) =>
    render(LabSpotlight, {
      ctx: {
        labs: buildLabs(
          [...entries, ...extra],
          entries.filter((e) => e.kind === "card"),
        ),
        courses: entries.filter((e) => e.kind === "course"),
        prefs: { focus: ["topic-summit-octopus-anatomy"] },
      },
    });
  assert.match(home(), /Inside and Outside an Octopus/);
  // The starter card leads to the learning path, a personal lab opens directly.
  assert.match(home(), /class="lab-graphic" aria-label="Отвори пътеката"/);
  const first = { ...newTopic(folder.id, "Caching"), created: 101, pin: true };
  const latest = { ...newTopic(folder.id, "Routing"), created: 102 };
  assert.match(home([latest, first]), /Routing/);
  assert.match(home([first]), /Caching/);
  assert.match(home([first]), /class="lab-graphic" aria-label="AI визуализация"/);
});

test("home map uses real completion, opens a leaf and honors the focused lesson", async () => {
  const { AtlasHero } = await import("../src/client/workspace/AtlasHero.tsx");
  const map = (courses, focus = []) => render(AtlasHero, { ctx: { courses, prefs: { focus } } });
  const a = {
    id: "course-a",
    name: "First",
    tone: "blue",
    lessons: [
      { id: "parent", name: "Parent", done: false },
      { id: "one", name: "Done", parentId: "parent", done: true },
      { id: "two", name: "Next leaf", parentId: "parent", done: false },
    ],
  };
  const b = {
    id: "course-b",
    name: "Second",
    tone: "teal",
    lessons: [{ id: "target", name: "Priority", done: false }],
  };
  const html = map([a, b]);
  assert.match(html, /Next leaf/);
  assert.match(html, /1 от 3/);
  assert.equal(html.match(/class="climbed"/g).length, 1);
  assert.match(map([a, b], ["course-b:target"]), /Priority/);
  assert.match(map([]), /Нова учебна пътека/);
  assert.match(map([{ ...a, lessons: [] }]), /Добави първата си тема/);
  assert.match(map([{ ...a, lessons: a.lessons.map((l) => ({ ...l, done: true })) }]), /Завършена пътека/);
});
