import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
const { SpaceView } = await import("../src/client/workspace/SpaceView.tsx");
const { defaults, materialize, totals } = await import("../src/shared/workspace/model.ts");
const { linked, replaceLinks, move, arrange, widget, widgetTypes, output, gateNames, kinds, card, spaces, parent } = await import("../src/shared/workspace/catalog.ts");
const { requestSchema } = await import("../src/server/workspace/validation.ts");
const check = (entry, key = entry.id) => requestSchema.safeParse({ entry, key, version: 1 }).success;
const get = (k) => defaults("M").find((x) => x.id === k);
const { buildLabs, newLab, newTopic, looseLab, looseTopic } = await import("../src/shared/labs/labTree.ts");
const gone = ["card-gates", "card-bits", "card-xor"].map((key) => ({ key, data: null, version: 1 }));
function labsMarkup(extra = [], detail = "", remove = gone) {
  const { items } = materialize("M", [
    ...remove,
    ...extra.map((e) => ({ key: e.id, version: 1, data: JSON.stringify(e) })),
  ]);
  const cards = items.filter((e) => e.kind === "card");
  const ctx = {
    cards,
    labs: buildLabs(items, cards),
    categories: [],
    apps: items.filter((e) => e.kind === "app"),
    courses: [],
    projects: [],
    boards: [],
    tasks: [],
    graph: { pairs: [] },
    prefs: {},
    api: { saving: false, data: { snapshot: { plan: { decisions: [] } } } },
  };
  assert.ok(ctx.apps.some((app) => app.id === "app-hardware-lab" && app.star));
  return renderToStaticMarkup(createElement(SpaceView, { ctx, page: "labs", detail }));
}
test("Labs starts at labs only, legacy tab URLs never create loose activities", () => {
  for (const route of ["", "all", "exercise", "experiment", "simulator"]) {
    const empty = labsMarkup([], route);
    assert.match(empty, /Нов лаб/);
    assert.doesNotMatch(
      empty,
      /Нова AI визуализация|Нов експеримент|Ново упражнение|Нова тема|Предишни записи|AI студио|Storage lab|Hardware Lab|view=lab|x-tile|x-tabs/,
    );
  }
});
test("labs have three tabs, keep old experiments visible and never mix activities", () => {
  const a = { ...newLab(), name: "System Design" },
    b = { ...newLab(), name: "Algorithms" };
  const one = newTopic(a.id, "Latency"),
    two = newTopic(a.id, "Caching"),
    three = newTopic(b.id, "Graphs");
  const all = [
    a,
    b,
    one,
    two,
    three,
    ...["simulator", "experiment", "exercise"].map((type) => ({
      ...card("card-my-" + type, type, "Demo-" + type),
      topicId: one.id,
    })),
  ];
  assert.ok(all.every((x) => check(x)));
  const home = labsMarkup(all);
  assert.match(home, /System Design/);
  assert.match(home, /Algorithms/);
  for(const name of ["Latency","Caching","Graphs"]) assert.ok(home.includes(name));
  assert.doesNotMatch(home, /Demo-|Нова тема|Нов експеримент/);
  const t = labsMarkup(all, a.id);
  assert.match(t, /Latency/);
  assert.match(t, /Caching/);
  assert.match(t, /Нов лаб/);
  assert.doesNotMatch(t, /Graphs|Demo-|Ново упражнение/);
  const theory = labsMarkup(all, one.id);
  for (const label of ["Теория", "Визуализация", "Упражнение"]) assert.ok(theory.includes(label));
  assert.doesNotMatch(theory, /Нова AI визуализация|Нов експеримент|Ново упражнение|Demo-/);
  const sim = labsMarkup(all, one.id + "~simulation"),
    practice = labsMarkup(all, one.id + "~exercise");
  assert.match(sim, /Нова AI визуализация/);
  assert.doesNotMatch(sim, /Нов експеримент/);
  assert.match(sim, /aria-label="Назад към System Design"/);
  assert.match(sim, /Отвори в AI студио/);
  assert.doesNotMatch(sim, /Demo-exercise|Ново упражнение/);
  assert.match(practice, /Ново упражнение/);
  assert.doesNotMatch(practice, /Demo-simulator|Demo-experiment|Нова AI визуализация|AI студио|Платна и чат/);
  for (const type of ["simulator", "experiment", "exercise"]) {
    const view = type === "exercise" ? practice : sim;
    if (type !== "exercise") assert.ok(view.includes("AI студио · Demo-" + type));
    for (const action of ["Редактирай", "Изтрий"]) assert.ok(view.includes(action + " · Demo-" + type));
  }
  for (const other of [two, three])
    for (const suffix of ["", "~simulation", "~exercise"])
      assert.doesNotMatch(labsMarkup(all, other.id + suffix), /Demo-/);
  assert.equal(check({ ...one, labId: two.id }), false);
  assert.equal(check({ ...card("card-a", "note", "abc"), topicId: one.id }), false);
  assert.equal(check({ ...card("card-a", "simulator", "abc"), topicId: a.id }), false);
});
test("exercise details retain question checks but have no simulation or studio action", () => {
  const html = labsMarkup([], "card-xor", []);
  assert.match(html, /Провери/);
  assert.match(html, /Покажи решението/);
  assert.doesNotMatch(html, /AI студио|Платна и чат|Нова AI визуализация|ls-invite/);
});
test("back resolves the parent tab for cards, direct canvas URLs, and older unfiled content", async () => {
  const { labLocation, labActivity, supportsStudio } = await import("../src/client/labs/paths.ts");
  const lab = newLab(),
    t = newTopic(lab.id, "Routing");
  const cards = ["exercise", "simulator", "experiment"].map((type) => ({
    ...card("card-" + type, type, "Demo-" + type),
    topicId: t.id,
  }));
  const tree = buildLabs([lab, t, ...cards], cards);
  const back = (path) => labLocation(tree, path).back;
  assert.equal(back("card-exercise"), t.id + "~exercise");
  for (const path of [
    "card-simulator",
    "info-card-simulator",
    "studio",
    "studio-card-simulator",
    "studio-card-simulator~uuid",
    "card-experiment",
  ])
    assert.equal(back(path), t.id + "~simulation");
  assert.equal(back(t.id + "~exercise"), lab.id);
  assert.equal(back(t.id + "~simulation"), lab.id);
  assert.equal(back(lab.id), "");
  assert.equal(labActivity(tree, "studio").type, "simulator");
  assert.equal(labActivity(tree, "studio-card-exercise~uuid").id, "card-exercise");
  assert.deepEqual(
    tree
      .items(t.id)
      .filter(supportsStudio)
      .map((c) => c.type),
    ["simulator", "experiment"],
  );
  const legacy = buildLabs([], [get("card-xor")]);
  assert.equal(labActivity(legacy, "studio"), undefined);
  assert.equal(labLocation(legacy, "card-xor").back, looseTopic + "~exercise");
});
test("pre-hierarchy lab cards have an editable fallback only until the last activity is moved or removed", () => {
  const legacy = card("card-custom", "exercise", "Old example");
  const a = { ...newLab(), name: "A" },
    t = newTopic(a.id, "T");
  assert.match(labsMarkup([legacy]), /Предишни записи/);
  assert.match(labsMarkup([legacy], looseLab), /Общ лаб/);
  assert.match(labsMarkup([legacy], looseTopic + "~exercise"), /Редактирай · Old example/);
  assert.doesNotMatch(labsMarkup([{ ...legacy, topicId: t.id }, t, a]), /Предишни записи/);
  assert.match(labsMarkup([{ ...legacy, topicId: t.id }], looseTopic + "~exercise"), /Old example/);
  assert.match(labsMarkup([], looseTopic + "~simulation", []), /Логически елементи/);
  assert.doesNotMatch(labsMarkup([], looseTopic), /Логически елементи|Предишни записи/);
});
test("theory and exercises persist without revealing the answer or losing the old pair", async () => {
  const { Practice } = await import("../src/client/learning/Questions.tsx"),
  { questions, questionFields, correctAnswer } = await import("../src/client/learning/questionRules.ts");
  const topic = { ...newTopic("lab-a", "Hashing"), theory: "## Обяснение\nРазпределение" };
  const roundtrip = (entry) => requestSchema.parse({ key: entry.id, entry, version: 1 }).entry;
  assert.deepEqual(roundtrip(topic).theory, topic.theory);
  assert.ok(!check({ ...topic, theory: "x".repeat(32001) }));
  const before = get("card-xor");
  assert.deepEqual(questions(before), [{ question: before.details, answer: "6" }]);
  const more = { question: "Какво значи TTL?", answer: "Time To Live" };
  const updated = roundtrip({ ...before, ...questionFields([...questions(before), more]) });
  assert.deepEqual(questions(updated), [...questions(before), more]);
  const html = renderToStaticMarkup(createElement(Practice, { card: updated }));
  assert.match(html, /Какво значи TTL/);
  assert.doesNotMatch(html, /Time To Live/);
  assert.equal(html.match(/>Провери</g)?.length, 2);
  assert.equal(correctAnswer(more.answer, "  time to   live "), true);
  assert.equal(correctAnswer("5", "6"), false);
  assert.equal(questionFields(questions(updated).slice(1)).details, more.question);
  assert.equal(check({ ...updated, moreQuestions: [{ question: " ", answer: "oops" }] }), false);
  assert.equal(check({ ...updated, type: "note" }), false);
});
test("simulation links open studio directly, exercise links retain their question view", async () => {
  const { visit } = await import("../src/client/workspace/navigation.ts");
  const routes = [];
  const ctx = { go: (...args) => routes.push(args) };
  visit(ctx, get("card-gates"));
  visit(ctx, get("card-xor"));
  assert.deepEqual(routes, [
    ["labs", "studio-card-gates"],
    ["labs", "card-xor"],
  ]);
  const markup = labsMarkup([], "card-gates", []);
  assert.doesNotMatch(markup, /Платна и чат|Свързани записи/);
  assert.match(markup, /Зареждане на студиото/);
  assert.match(markup, /aria-label="Назад към AI визуализации · Общ лаб"/);
});
test("v3 profile and course overrides stay unchanged alongside new initial content", () => {
  const old = { kind: "profile", id: "profile", name: "B", simPin: false, external: false };
  const custom = { ...get("course-system"), name: "Custom", lessons: [] };
  const { items } = materialize(
    "A",
    [old, custom].map((x) => ({ key: x.id, version: 4, data: JSON.stringify(x) })),
  );
  for (const v of [old, custom]) {
    assert.ok(check(v));
    assert.deepEqual(
      items.find((x) => x.id === v.id),
      v,
    );
  }
  assert.equal(totals(get("course-math").lessons).done, 0);
  assert.equal(get("card-masters"),undefined);
  assert.ok(!defaults("").some(e=>e.kind==="project" || (e.kind==="card" && ["personal","engineering"].includes(parent(e.type)))));
});
test("all domains map to pages, all content types persist, unsafe edits are rejected", () => {
  for (const type of kinds) {
    assert.ok(spaces.includes(parent(type)));
    const e = card("card-test", type, "Demo");
    assert.ok(check(e));
    assert.ok(!check({ ...e, url: "javascript:alert(1)" }));
    assert.ok(!check({ ...e, id: "course-system" }));
  }
  assert.ok(check({ kind: "category", name: "Тест", tone: "blue", id: "category-test" }));
  assert.ok(!check({ ...get("card-git"), status: 20 }));
});
test("cross-module links are bidirectional, unique and removable without losing unrelated edges", () => {
  const t = "task:project-sim:5",
    g = replaceLinks(get("graph-links"), "card-git", [t, t, "card-git", "course-algo"]);
  assert.ok(check(g));
  assert.ok(!check(null, g.id));
  assert.deepEqual(linked(g, t), ["card-git"]);
  assert.deepEqual(linked(g, "card-git"), [t, "course-algo"]);
  assert.ok(!check({ ...g, pairs: [...g.pairs, [t, "card-git"]] }));
  assert.deepEqual(linked(replaceLinks(g, t, []), "card-git"), ["course-algo"]);
  assert.deepEqual(linked(g, "project-sim"),[]);
  assert.ok(linked(g, "course-system").includes("card-ddia"));
});
test("widget data survives storage and cannot contain duplicate widget IDs", () => {
  const b = { ...get("board-focus"), widgets: widgetTypes.map((k) => widget("widget-" + k, k)) };
  assert.ok(check(b));
  assert.equal(b.widgets.length, 10);
  assert.ok(!check({ ...b, widgets: [b.widgets[0], b.widgets[0]] }));
  assert.ok(!check({ ...b, widgets: [{ ...b.widgets[0], target: 0 }] }));
  const { items } = materialize("M", [{ key: b.id, version: 1, data: JSON.stringify(b) }]);
  assert.deepEqual(
    items.find((x) => x.id === b.id),
    b,
  );
});
test("ordering preserves new and unlisted items and leaves original immutable", () => {
  const ids = ["a", "b", "c", "d"];
  assert.deepEqual(move(ids, 1, 3), ["a", "c", "d", "b"]);
  assert.deepEqual(
    arrange(
      ids.map((id) => ({ id })),
      ["c", "a", "deleted"],
    ).map((x) => x.id),
    ["c", "a", "b", "d"],
  );
  assert.deepEqual(ids, ["a", "b", "c", "d"]);
  assert.ok(
    check({
      ...get("profile"),
      start: "board-focus",
      order: { spaces: [...spaces].reverse() },
      compact: true,
      accent: "teal",
    }),
  );
});
test("profile preferences preserve explicit opt-outs for compact view and quick notes", () => {
  const profile = get("profile");
  assert.ok(check(profile));
  assert.ok(!check({ ...profile, quickNote: "false" }));
  const { entry } = requestSchema.parse({
    key: profile.id,
    version: 1,
    entry: { ...profile, compact: false, quickNote: false },
  });
  assert.equal(entry.compact, false);
  assert.equal(entry.quickNote, false);
});
test("interactive gates match truth tables", () => {
  assert.deepEqual(
    gateNames.map((g) =>
      [
        [0, 0],
        [0, 1],
        [1, 0],
        [1, 1],
      ]
        .map(([x, y]) => output(g, x, y))
        .join(""),
    ),
    ["0001", "0111", "0110", "1110", "1000", "1001", "1100"],
  );
});
test("topic tabs remain present for a direct canvas link and exercise details", () => {
  const lab = newLab(),
    topic = newTopic(lab.id, "Routing");
  const entries = [
    lab,
    topic,
    ...["simulator", "exercise"].map((type) => ({
      ...card("card-" + type, type, "Demo-" + type),
      topicId: topic.id,
    })),
  ];
  for (const [route, tab] of [
    [topic.id + "~overview", "Общ преглед"],
    [topic.id, "Теория"],
    [topic.id + "~exercise", "Упражнение"],
    ["card-exercise", "Упражнение"],
    ["studio-card-simulator~uuid", "Визуализация"],
  ]) {
    const html = labsMarkup(entries, route);
    assert.match(html, /Routing/);
    const nav = html.match(/<nav class="lab-nav".*?<\/nav>/g);
    assert.equal(nav?.length, 1);
    assert.equal(nav[0].match(/<button/g)?.length, 3);
    if (route.endsWith("~overview")) {
      assert.match(html, /Demo-simulator/);
      assert.match(html, /Demo-exercise/);
      assert.ok(html.includes(tab));
      continue;
    }
    assert.match(nav[0].split('aria-current="page"')[1].split("</button>")[0], new RegExp(tab));
    assert.doesNotMatch(html, /Към тема ·|Дейност в темата|ls-heading|ls-context/);
  }
});
test("exercise footer manages questions independently of course progress", () => {
  const html = labsMarkup([], "card-xor", []);
  assert.ok(html.indexOf("Добави въпрос") > html.indexOf("Покажи решението"));
  assert.match(html, /Премахни въпрос/);
  assert.doesNotMatch(html, /Упражних|Реших сам|Транзакции и изолация/);
});
test("removing any question including the last keeps the exercise reusable", async () => {
  const { savedQuestions, questionFields } = await import("../src/client/learning/questionRules.ts");
  const save = (c, rows) =>
    requestSchema.parse({ key: c.id, version: 1, entry: { ...c, ...questionFields(rows) } }).entry;
  const rows = ["A", "B", "C"].map((question) => ({ question, answer: question.toLowerCase() }));
  const c = save(get("card-xor"), rows);
  const reduced = save(
    c,
    savedQuestions(c).filter((_, i) => i !== 1),
  );
  assert.deepEqual(savedQuestions(reduced), [rows[0], rows[2]]);
  const last = save(reduced, savedQuestions(reduced).slice(1));
  assert.deepEqual(savedQuestions(last), [rows[2]]);
  const empty = save(last, []);
  assert.deepEqual(savedQuestions(empty), []);
  const html = labsMarkup([empty], empty.id, []);
  assert.match(html, /Добави въпрос/);
  assert.doesNotMatch(html, /Премахни въпрос|Покажи решението/);
  assert.deepEqual(savedQuestions(save(empty, [rows[1]])), [rows[1]]);
});

test("Lab links default to the overview and retain explicitly selected activities", async () => {
  const { targets, wikiLink } = await import("../src/client/workspace/navigation.ts");
  const { assignedLinks, lessonLinkIds, updateLessonLinks } = await import("../src/client/learning/lessons.ts");
  const lab = newLab(), topic = newTopic(lab.id, "Routing");
  const cards = ["simulator", "exercise"].map(type => ({ ...card("card-" + type, type, type), topicId: topic.id }));
  const owners = new Map(cards.map(c => [c.id, topic.id]));
  const ids = [...owners.keys()];
  const inherited = assignedLinks({}, [topic.id, ...ids], owners);
  assert.deepEqual(inherited, [topic.id]);
  assert.deepEqual(assignedLinks({}, ids, owners), [topic.id]);
  const hidden = { hiddenLinks: ids };
  const automatic = assignedLinks(hidden, ids, owners);
  assert.deepEqual(lessonLinkIds(hidden, automatic), []);
  assert.deepEqual(updateLessonLinks(hidden, [], automatic).hiddenLinks, ids);
  const lesson = updateLessonLinks({}, ids, inherited);
  assert.deepEqual(lessonLinkIds(lesson, inherited), ids);
  const routes = [];
  const ctx = { labs:buildLabs([lab,topic], cards), cards, projects:[], courses:[], apps:[], tasks:[], boards:[],
    go:(page,path) => routes.push([page,path]) };
  const choices = targets(ctx);
  wikiLink(ctx, topic.name)();
  assert.deepEqual(routes.pop(), ["labs",topic.id+"~overview"]);
  assert.equal(choices[0].id,topic.id);
  for(const id of [topic.id,topic.id.replace("topic-","read-"),...ids]) choices.find(item => item.id === id).run();
  assert.deepEqual(routes, [["labs",topic.id+"~overview"],["labs",topic.id],["labs","studio-card-simulator"],["labs","card-exercise"]]);
});

test("Lab cards show actual practice scores and conceal incomplete test grades", () => {
  const lab = newLab(), topic = newTopic(lab.id, "Bits");
  const task = { ...card("card-bits-review", "exercise", "Review", "1 + 1", "2"),
    topicId: topic.id, moreQuestions: [{ question: "1 + 2", answer: "3" }], results: ["correct", null] };
  assert.match(labsMarkup([lab, topic, task]), /1 от 2/);
  const hidden = labsMarkup([lab, topic, { ...task, exerciseMode: "test" }]);
  assert.doesNotMatch(hidden, /1 от 2/);
  assert.match(hidden, /В ход/);
});
test("Theory sketches round-trip through Markdown and reject unsupported shapes", async () => {
  const { sketch, blankSketch, Sketch } = await import("../src/client/labs/Sketch.tsx");
  const { blocks, joinBlocks } = await import("../src/client/labs/theoryBlocks.ts");
  const shape = {kind: 1, x: 10, y: 30, w: 60, h: 50, points: [], text: "A & B"};
  const source = blankSketch.replace("[]", JSON.stringify([shape]));
  const parts = blocks(joinBlocks(["## A", source, "After"]));
  assert.deepEqual(sketch(parts[1]), [shape]);
  assert.equal(sketch(source.replace('"kind":1', '"kind":17')), undefined);
  assert.match(renderToStaticMarkup(createElement(Sketch, { items: sketch(parts[1]) })), /A &amp; B/);
});
