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
  const show = (p) => render(Projects, { ctx: { projects: [p], labs: [], prefs: {}, api: { saving: false } } });
  const html = show(project);
  assert.match(html, /75%/);
  assert.match(html, /3 от 4 задачи/);
  assert.match(html, /<rect width="300"/);
  assert.match(html, /2026-12-25/);
  assert.match(html, /Срок до/);
  assert.match(html, /Закачи · One/);
  assert.match(html, /Опции · One/);
  assert.match(show({ ...project, pin: true }), /Откачи · One/);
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
  // The card is a title, a description and one button that opens the lab itself.
  assert.match(home(), /<p>[^<]{10,}<\/p>/);
  assert.equal(home().match(/<button/g).length, 1);
  assert.match(home(), /aria-label="Отвори лаба · Inside and Outside an Octopus"/);
  const first = { ...newTopic(folder.id, "Caching"), created: 101, pin: true };
  const latest = { ...newTopic(folder.id, "Routing"), created: 102 };
  assert.match(home([latest, first]), /Routing/);
  assert.match(home([first]), /Caching/);
  assert.doesNotMatch(home() + home([first]), /lab-graphic|lab-cover/);
});

test("home map uses real completion, opens a leaf and honors the focused lesson", async () => {
  const { AtlasHero } = await import("../src/client/workspace/AtlasHero.tsx");
  const map = (courses, focus = []) => render(AtlasHero, { ctx: { courses, prefs: { focus } } });
  const a = {
    id: "course-a",
    name: "First",
    tone: "blue",
    lessons: [
      { id: "first", name: "Climbed", done: true },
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
  assert.match(html, /1 от 2/);
  assert.equal(html.match(/class="climbed"/g).length, 1);
  assert.match(map([a, b], ["course-b:target"]), /Priority/);
  assert.match(map([]), /Нова учебна пътека/);
  assert.match(map([{ ...a, lessons: [] }]), /Добави първата си тема/);
  assert.match(map([{ ...a, lessons: a.lessons.map((l) => ({ ...l, done: true })) }]), /Завършена пътека/);
});

test("visitors see what the app is for next to the forms, in their browser language", async () => {
  const { PublicStart } = await import("../src/client/auth/PublicStart.tsx");
  const { LabPreview } = await import("../src/client/auth/LabPreview.tsx");
  const { LearningPreview, NotePreview, ProjectPreview } = await import("../src/client/auth/previews.tsx");
  const { translate } = await import("../src/client/i18n/index.ts");
  const { preferredLanguage } = await import("../src/shared/languages.ts");
  assert.equal(preferredLanguage("ko-KR,ko;q=0.9,en;q=0.8"), "ko");
  assert.equal(preferredLanguage("de-DE,bg;q=0.8"), "bg");
  assert.equal(preferredLanguage("de-DE"), "en");
  assert.equal(preferredLanguage(null), "en");
  const html = render(PublicStart, { initial: "en" });
  assert.match(html, /Sign up/);
  assert.equal(html.match(/role="tab"/g).length, 4);
  assert.match(html, /10 of 40 topics climbed/);
  assert.match(html, /action="\/auth\/sign-in"/);
  assert.match(html, /data-open="false"/);
  // Every word of the previews is translated.
  for (const language of ["en", "ko"])
    for (const Preview of [LearningPreview, LabPreview, NotePreview, ProjectPreview])
      assert.doesNotMatch(render(Preview, { t: (text) => translate(text, language) }), /[а-я]/i);
  assert.match(render(LabPreview, { t: (text) => text }), /Растяща луна.*Осветени са 76%/);

  const failed = render(PublicStart, { initial: "en", registration: "invalid" });
  assert.match(failed, /data-open="true"/);
  assert.match(failed, /action="\/auth\/sign-up"[\s\S]*role="alert"/);
  assert.match(failed, /name="confirmPassword"/);
  assert.match(render(WorkspaceSignIn, { registration: "form" }), /href="\/\?signIn=form"/);
});

test("a new account is guided until the tutorial ends, then finished topics leave focus", async () => {
  const { firstExpedition } = await import("../src/client/workspace/Expedition.tsx");
  const { selectedFocus } = await import("../src/client/core/focus.tsx");
  const { AtlasHero } = await import("../src/client/workspace/AtlasHero.tsx");
  const { tutorial } = await import("../src/server/workspace/tutorial.ts");
  const course = tutorial("en", 100).entries.find((e) => e.kind === "course");
  const finished = { ...course, lessons: course.lessons.map((l) => ({ ...l, done: true })) };
  const ctx = (extra = {}) => ({
    courses: [course],
    projects: [],
    tasks: [],
    cards: [],
    labs: { topics: [], items: () => [] },
    prefs: { focus: [course.id + ":intro"] },
    ...extra,
  });
  assert.equal(firstExpedition(ctx()), course);
  assert.equal(firstExpedition(ctx({ projects: [{ id: "project-mine", todos: [] }] })), undefined);
  assert.equal(firstExpedition(ctx({ prefs: { homeLayout: ["hero"] } })), undefined);
  assert.equal(firstExpedition(ctx({ courses: [finished] })), undefined);
  assert.equal(selectedFocus(ctx()).length, 1);
  assert.equal(selectedFocus(ctx({ courses: [finished] })).length, 0);
  // A whole path can be in focus too, and stays there until it is taken out.
  const path = { prefs: { focus: [course.id] } };
  assert.equal(selectedFocus(ctx(path))[0].next, course.lessons[0].name);
  assert.equal(selectedFocus(ctx({ ...path, courses: [finished] }))[0].next, "Завършена пътека");
  assert.match(render(AtlasHero, { ctx: ctx({ courses: [finished] }) }), /Създай своя пътека/);
  assert.doesNotMatch(render(AtlasHero, { ctx: ctx() }), /Създай своя пътека/);
  // An empty place for the first own path stands next to the tutorial until there is one.
  const own = { ...course, id: "course-own", name: "Mine" };
  assert.match(render(AtlasHero, { ctx: ctx() }), /data-peaks="2".*data-new="true".*Добави първата си тема/);
  assert.doesNotMatch(render(AtlasHero, { ctx: ctx({ courses: [course, own] }) }), /data-new="true"/);
});

test("a knowledge record can be deleted from its own page", async () => {
  const { resourceHandlers } = await import("../src/client/resources/handlers.ts");
  const { CardView } = await import("../src/client/knowledge/CardView.tsx");
  const { card } = await import("../src/shared/workspace/catalog.ts");
  const { buildLabs } = await import("../src/shared/labs/labTree.ts");
  for (const type of ["note", "book", "sheet", "resource"]) {
    const c = card("card-" + type, type, "Mine");
    const ctx = {
      cards: [c], projects: [], courses: [], apps: [], boards: [], tasks: [],
      labs: buildLabs([], []), graph: { pairs: [] }, prefs: {},
      api: { saving: false, data: { library: { items: [c] } } },
    };
    assert.match(render(CardView, { ctx, c }), /aria-label="Опции · Mine"/, type);
    assert.ok(resourceHandlers(ctx, c, { detail: true, share() {} }).delete, type);
  }
});

test("a topic is finished from the end of its page and can be reopened there", async () => {
  const { CompleteTopic } = await import("../src/client/learning/Subtopics.tsx");
  const lesson = { id: "a", name: "A", done: false };
  const view = (done, saving = false) =>
    render(CompleteTopic, {
      ctx: { api: { saving } },
      course: { id: "c", lessons: [lesson] },
      lesson: { ...lesson, done },
    });
  assert.match(view(false), /data-done="false".*Завърши темата/);
  assert.match(view(true), /data-done="true".*aria-label="Завършена\. Отбележи като незавършена"/);
  assert.match(view(false, true), /disabled=""/);
});

test("deleting a path from its card asks first and names what goes with it", async () => {
  const { Editor } = await import("../src/client/editors/Editor.tsx");
  const { defaults } = await import("../src/shared/workspace/model.ts");
  const entry = defaults("").find((item) => item.kind === "course");
  const ctx = { api: { data: { library: { items: [entry] } } }, open() {}, courses: [entry] };
  const html = render(Editor, { ctx, modal: { type: "course", entry, removing: "stay" } });
  assert.match(html, /Потвърди изтриването.* и темите към нея\? Можеш да я върнеш от Настройки → Кошче\./);
  assert.match(html, /Отказ.*Изтрий/);
});

test("a topic lists its records by the day they were added, undated ones last", async () => {
  const { Study } = await import("../src/client/learning/Study.tsx");
  const { buildLabs, newTopic, looseLab } = await import("../src/shared/labs/labTree.ts");
  const { card } = await import("../src/shared/workspace/catalog.ts");
  const lesson = { id: "l", name: "Тема", done: false };
  const course = { kind: "course", id: "course-c", name: "Път", lessons: [lesson] };
  const lessonRef = "course-c:l";
  const day = (n) => Date.UTC(2026, 0, n, 12);
  const cards = [
    { ...card("card-old", "note"), name: "Без ден", lessonRef },
    { ...card("card-late", "note"), name: "Късна", lessonRef, createdAt: day(9) },
    { ...card("card-early", "exercise"), name: "Ранна", lessonRef, createdAt: day(2) },
  ];
  const lab = { ...newTopic(looseLab, "Средна", lessonRef), created: day(5) };
  const ctx = {
    api: { saving: false },
    courses: [course],
    cards,
    projects: [],
    labs: buildLabs([lab], cards),
    graph: { kind: "graph", id: "graph-links", pairs: [] },
    prefs: {},
    apps: [],
    boards: [],
    categories: [],
    spaces: [],
    tasks: [],
    open() {},
    go() {},
  };
  const html = render(Study, { ctx, study: { course, lesson } });
  const list = html.slice(html.indexOf("study-record-list"), html.indexOf("study-record-actions"));
  const names = [...list.matchAll(/<strong>(.*?)<\/strong>/g)].map((match) => match[1]);
  assert.deepEqual(names, ["Ранна", "Средна", "Късна", "Без ден"]);
  assert.match(list, /Лаб <time dateTime="2026-01-05/);
  assert.match(list, /Без дата/);
});
