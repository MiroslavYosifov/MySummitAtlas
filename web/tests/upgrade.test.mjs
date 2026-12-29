import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "../tests/postgres.mjs";
const { saveEntry } = await import("../src/server/workspace/service.ts");
const { savePlan } = await import("../src/server/plan/service.ts");
const { restore, stamp, archive } = await import("../src/server/recovery/archive.ts");
const { defaults } = await import("../src/shared/workspace/model.ts");
const { seed } = await import("../src/server/plan/seed.ts");
const { card } = await import("../src/shared/workspace/catalog.ts");
const { readReply, prepare } = await import("../src/server/ai/openai.ts");
const { applyReply, tutorPrompt } = await import("../src/server/labs/chat.ts");
const { standard } = await import("../src/shared/labs/models.ts");
const makePayload = (...args) => prepare(tutorPrompt(...args));
const parseGeneration = (raw, history, prompt, mode, options = standard) =>
  applyReply(readReply(raw, options.model), history, prompt, mode, options);
const { collect } = await import("../src/server/ai/openai-stream.ts");
const { nextDate } = await import("../src/shared/domain/tasks.ts");
const { record } = await import("../src/shared/domain/lessons.ts");
test("history is scoped, versioned and captured only for successful writes", async (t) => {
  const d = await testDatabase(t),
    note = card("card-test", "note", "My note", "before");
  await saveEntry(d, "a", note.id, 0, note);
  await saveEntry(d, "a", note.id, 1, { ...note, details: "after" });
  assert.equal(await saveEntry(d, "a", note.id, 1, null), null);
  await saveEntry(d, "a", note.id, 2, null);
  await saveEntry(d, "a", "card-gates", 0, null);
  await savePlan(d, "a", 0, seed);
  await savePlan(d, "a", 1, { ...seed, tasks: seed.tasks.slice(1) });
  const rows = (await d.conn.query("select * from workspace_recovery order by created, ctid")).rows;
  assert.deepEqual(
    rows.map((x) => x.kind),
    ["version", "trash", "trash", "task"],
  );
  assert.equal(JSON.parse(rows[1].data).details, "after");
  assert.equal(JSON.parse(rows[3].data)[0].title, seed.tasks[0].title);
  assert.ok(rows.every((x) => x.owner === "a"));
});
test("archive covers starter data, preserves billing and rejects conflicts or invalid code", async (t) => {
  const d = await testDatabase(t),
    data = {
      workspace: defaults("M"),
      simPlan: seed,
      canvases: [
        {
          canvas: crypto.randomUUID(),
          card: "card-gates",
          title: "Test",
          versions: [{ n: 1, source: "<p>First</p>", label: "demo", time: 5 }],
          turns: [],
        },
      ],
    };
  const v = archive.safeParse(data);
  assert.equal(v.success, true, JSON.stringify(v.error));
  await d.conn.exec("INSERT INTO lab_usage VALUES('a','2026-12','id',1,'done',200)");
  const version = await stamp(d, "a");
  assert.equal(await restore(d, "a", data, version, true, []), data.workspace.length + 2);
  assert.equal(await restore(d, "a", data, version, true, []), "conflict");
  assert.equal(
    await restore(
      d,
      "a",
      data,
      await stamp(d, "a"),
      false,
      data.workspace.map((e) => e.id),
    ),
    0,
  );
  assert.equal((await d.conn.query("SELECT cost FROM lab_usage")).rows[0].cost, 200);
  assert.equal((await d.conn.query("SELECT COUNT(*)::integer AS n FROM lab_canvases WHERE owner='b'")).rows[0].n, 0);
  data.canvases[0].versions[0].source = "a".repeat(73000);
  assert.equal(await restore(d, "a", data, await stamp(d, "a"), true, []), "invalid");
});
test("patches touch only the selected source and ambiguity is rejected", () => {
  const h = {
    versions: [{ n: 1, source: "secret <p>Hi</p>", time: 10, label: "hello" }],
    turns: [],
  };
  const opt = { patch: true, selection: "<p>Hi</p>", model: "gpt-6-luna", effort: "none" };
  const o = JSON.parse(
    makePayload({ name: "x", details: "" }, "test", h, "edit", "edit", opt).body,
  );
  assert.ok(!o.input.includes("secret"));
  assert.equal(o.model, opt.model);
  const raw = (find) => ({
    usage: { input_tokens: 100, output_tokens: 100 },
    status: "completed",
    output: [
      {
        type: "message",
        content: [
          {
            type: "output_text",
            text: JSON.stringify({ reply: "ok", patches: [{ find, replace: "$&hello" }] }),
          },
        ],
      },
    ],
  });
  assert.ok(parseGeneration(raw("p"), h, "edit", "edit", opt).error);
  assert.deepEqual(parseGeneration(raw("Hi"), h, "edit", "edit", opt), { error: "", cost: 60 });
  assert.equal(h.versions.at(-1).source, "secret <p>$&hello</p>");
});
test("incremental replies stream without uncommitted code", async () => {
  const lines = [
    { type: "response.output_text.delta", delta: '{"reply":"Да' },
    { type: "response.output_text.delta", delta: '!","source":"<p>test</p>"}' },
    { type: "response.completed", response: { status: "completed" } },
  ];
  const output = [];
  const res = await collect(
    new Response(lines.map((x) => "data: " + JSON.stringify(x) + "\n\n").join("")),
    (s) => output.push(s),
  );
  assert.deepEqual(output, ["Да", "Да!"]);
  assert.equal(res.status, "completed");
});
test("month ends, leap years and spaced repetitions", () => {
  assert.equal(nextDate("2028-01-31", "monthly"), "2028-02-29");
  assert.equal(nextDate("2026-12-29", "weekly"), "2027-01-05");
  const first = record({ name: "X", done: false, id: "x" }, "ok", true);
  const second = record(first, "ok", true);
  assert.equal(second.next - second.history[0].time, 3 * 86400000);
  assert.equal(record(second, "again", false).level, 0);
});
test("lab hierarchy survives backup and moves without re-keying the canvas; no cross-user writes or non-empty deletes", async (t) => {
  const { newLab, newTopic } = await import("../src/shared/labs/labTree.ts");
  const d = await testDatabase(t),
    lab = { ...newLab(), name: "System Design" },
    first = newTopic(lab.id, "Routing"),
    second = newTopic(lab.id, "Rate limits");
  const a = { ...card("card-client", "simulator", "Requests"), topicId: first.id };
  assert.equal(await saveEntry(d, "a", first.id, 0, first), "invalid");
  for (const entry of [lab, first, second, a])
    assert.equal((await saveEntry(d, "a", entry.id, 0, entry)).version, 1);
  assert.equal(await saveEntry(d, "b", first.id, 0, first), "invalid");
  assert.equal(await saveEntry(d, "b", a.id, 0, a), "invalid");
  await d.conn.query(
    "INSERT INTO lab_canvases(owner,card,canvas,title,revision,data,updated) VALUES($1,$2,$3,$4,1,$5,1)",
    ["a", a.id, "canvas-1", "Test", JSON.stringify({ turns: [{ reply: "OK" }], versions: [{ n: 2 }] })],
  );
  assert.equal(await saveEntry(d, "a", lab.id, 1, null), null);
  assert.equal(await saveEntry(d, "a", first.id, 1, null), null);
  assert.equal((await d.conn.query("SELECT COUNT(*)::integer AS n FROM workspace_recovery")).rows[0].n, 0);
  const moved = { ...a, topicId: second.id };
  assert.equal((await saveEntry(d, "a", a.id, 1, moved)).version, 2);
  assert.equal((await saveEntry(d, "a", first.id, 1, null)).version, 2);
  assert.equal(await saveEntry(d, "a", a.id, 2, a), "invalid");
  const { rows: [current] } = await d.conn.query(
    "SELECT c.data FROM workspace_entries w JOIN lab_canvases c ON c.owner=w.owner AND w.entry_key=c.card WHERE w.data::jsonb ->> 'topicId'=$1 AND w.owner='a'",
    [second.id],
  );
  assert.equal(JSON.parse(current.data).turns[0].reply, "OK");
  const parsed = archive.safeParse({ workspace: [lab, second, moved] });
  assert.ok(parsed.success);
  assert.equal(parsed.data.workspace[2].topicId, second.id);
  assert.equal(parsed.data.workspace[1].labId, lab.id);
  assert.equal(
    (await d.conn.query("SELECT COUNT(*)::integer AS n FROM workspace_recovery WHERE kind='trash'")).rows[0].n,
    1,
  );
});
test("archive and version history retain topic theory and independent question pairs", async (t) => {
  const { newLab, newTopic } = await import("../src/shared/labs/labTree.ts");
  const d = await testDatabase(t),
    lab = { ...newLab(), name: "System design" },
    topic = { ...newTopic(lab.id, "Caching"), theory: "## LRU\nKeep recent keys." };
  const activity = {
    ...card("card-review", "exercise", "Review", "First?", "A"),
    topicId: topic.id,
    moreQuestions: [{ question: "Second?", answer: "B" }],
  };
  const parsed = archive.parse({ workspace: [lab, topic, activity] });
  for (const row of parsed.workspace)
    assert.equal((await saveEntry(d, "a", row.id, 0, row)).version, 1);
  const read = async (id) => {
    const { rows: [row] } = await d.conn.query("select data from workspace_entries where owner='a' and entry_key=$1", [id]);
    return JSON.parse(row.data);
  };
  assert.equal((await read(topic.id)).theory, topic.theory);
  assert.deepEqual((await read(activity.id)).moreQuestions, activity.moreQuestions);
  const updated = { ...activity, moreQuestions: [{ question: "Next?", answer: "C" }] };
  assert.equal((await saveEntry(d, "a", activity.id, 1, updated)).version, 2);
  assert.deepEqual(
    JSON.parse(
      (await d.conn.query("select data from workspace_recovery where owner='a' and ref=$1 and kind='version'", [activity.id])).rows[0].data,
    ).moreQuestions,
    activity.moreQuestions,
  );
  assert.equal(await saveEntry(d, "a", activity.id, 1, activity), null);
  assert.deepEqual((await read(activity.id)).moreQuestions, updated.moreQuestions);
});

test("learning topics can link existing labs and notes without moving or deleting records", async () => {
  const { lessonLinkIds, updateLessonLinks } = await import("../src/shared/domain/lessons.ts");
  const { requestSchema } = await import("../src/shared/contracts/workspace.ts");
  const lesson = {
    id: "topic-learning",
    name: "Caching",
    done: false,
    description: "Cache invalidation",
    priority: "High",
  };
  const automatic = ["card-auto", "topic-auto"];
  const linked = updateLessonLinks(lesson, ["lab-existing", "card-note", "topic-auto"], automatic);
  assert.deepEqual(lessonLinkIds(linked, automatic), ["lab-existing", "card-note", "topic-auto"]);
  assert.deepEqual(linked.hiddenLinks, ["card-auto"]);
  const course = {
    kind: "course",
    id: "course-test",
    name: "System Design",
    details: "",
    url: "",
    tone: "violet",
    symbol: "book",
    pin: false,
    lessons: [linked],
  };
  const parsed = requestSchema.parse({ version: 1, key: course.id, entry: course });
  assert.deepEqual(parsed.entry.lessons[0], linked);
  const relinked = updateLessonLinks(linked, ["card-auto", "card-note"], automatic);
  assert.deepEqual(lessonLinkIds(relinked, automatic), ["card-note", "card-auto"]);
  assert.deepEqual(lessonLinkIds(relinked, [...automatic, "card-new"]), [
    "card-note",
    "card-auto",
    "card-new",
  ]);
});

test("learning note links return to the exact topic and respect removed links", async () => {
  const { studyLocation, studyPath, keyFor } = await import("../src/shared/domain/lessons.ts");
  const { workspaceReturnTo } = await import("../src/shared/routes.ts");
  const { card } = await import("../src/shared/workspace/catalog.ts");
  const first = { id: "topic-first", name: "Transactions", done: true };
  const second = { id: "topic-second", name: "Caching", done: false, links: ["card-manual"] };
  const course = { id: "course-system", lessons: [first, second] };
  const automatic = { ...card("card-automatic", "note"), lessonRef: keyFor(course, second) };
  const manual = card("card-manual", "note");
  const cards = [automatic, manual];
  const path = studyPath(course.id, second.id, automatic.id);
  assert.equal(workspaceReturnTo("/#learning/" + path), "/#learning/" + path);
  assert.equal(studyLocation([course], cards, course.id).lesson, first);
  assert.equal(studyLocation([course], cards, path).note, automatic);
  assert.equal(studyLocation([course], cards, studyPath(course.id, second.id, manual.id)).note, manual);
  assert.equal(studyLocation([course], cards, studyPath(course.id, first.id, automatic.id)).note, undefined);
  const hidden = { ...course, lessons: [first, { ...second, hiddenLinks: [automatic.id] }] };
  assert.equal(studyLocation([hidden], cards, path).note, undefined);
});

test("confirmed tree deletion is atomic, scoped, recoverable and rejects unseen children", async (t) => {
  const { removeLabTree } = await import("../src/server/workspace/service.ts");
  const { newLab, newTopic, buildLabs } = await import("../src/shared/labs/labTree.ts");
  const { materialize } = await import("../src/shared/workspace/model.ts");
  const d = await testDatabase(t),
    lab = { ...newLab(), name: "One" },
    other = { ...newLab(), name: "Two" },
    first = { ...newTopic(lab.id, "First"), theory: "Retain theory" },
    second = newTopic(lab.id, "Second"),
    outside = newTopic(other.id, "Outside"),
    sim = { ...card("card-tree-sim", "simulator", "Sim"), topicId: first.id },
    exercise = { ...card("card-tree-ex", "exercise", "Exercise"), topicId: first.id },
    note = card("card-tree-note", "note", "Independent note");
  for (const e of [lab, other, first, second, outside, sim, exercise, note])
    await saveEntry(d, "a", e.id, 0, e);
  await saveEntry(d, "b", lab.id, 0, lab);
  await d.conn.query("INSERT INTO lab_canvases VALUES($1,$2,$3,$4,$5,$6,$7)",
    ["a", sim.id, "canvas-1", "Test", 1, JSON.stringify({ turns: [], versions: [{ n: 1 }] }), 1]);
  const versions = (...items) => Object.fromEntries(items.map((e) => [e.id, 1]));
  const state = async () => materialize("", (await d.conn.query(
    "SELECT entry_key as key,version,data FROM workspace_entries WHERE owner='a'",
  )).rows);
  assert.equal(await removeLabTree(d, "a", first.id, versions(first)), null);
  assert.equal(await removeLabTree(d, "a", first.id, versions(first, sim, exercise, note)), null);
  assert.equal(
    await removeLabTree(d, "a", first.id, { ...versions(first, sim), [sim.id]: 0 }),
    null,
  );
  const update = saveEntry(d, "a", sim.id, 1, sim);
  const staleDelete = removeLabTree(d, "a", first.id, versions(first, sim));
  const [saved, rejected] = await Promise.all([update, staleDelete]);
  assert.equal(saved.version, 2);
  assert.equal(saved.entry.id, sim.id);
  assert.equal(rejected, null);
  assert.equal((await d.conn.query("SELECT COUNT(*)::integer AS n FROM workspace_recovery")).rows[0].n, 0);
  assert.deepEqual(
    await removeLabTree(d, "a", first.id, { ...versions(first, sim), [sim.id]: 2 }),
    { [first.id]: 2, [sim.id]: 3 },
  );
  let current = await state();
  assert.ok(
    [lab, other, second, outside, note, exercise].every((e) => current.items.some((x) => x.id === e.id)),
  );
  assert.ok([first, sim].every((e) => !current.items.some((x) => x.id === e.id)));
  const trash = (await d.conn.query("SELECT ref,data FROM workspace_recovery WHERE owner='a'")).rows;
  assert.equal(trash.length, 2);
  assert.equal(JSON.parse(trash.find((x) => x.ref === first.id).data).theory, "Retain theory");
  assert.equal(
    (await d.conn.query("SELECT COUNT(*)::integer AS n FROM lab_canvases WHERE owner='a' AND card=$1", [sim.id])).rows[0].n,
    1,
  );
  assert.ok(await saveEntry(d, "a", first.id, 2, first));
  assert.ok(await saveEntry(d, "a", sim.id, 3, sim));
  assert.ok(await saveEntry(d, "a", exercise.id, 1, exercise));
  current = await state();
  const expected = Object.fromEntries(
    [lab, first, second, sim].map((e) => [e.id, current.versions[e.id]]),
  );
  assert.ok(await removeLabTree(d, "a", lab.id, expected));
  current = await state();
  assert.ok([other, outside, note].every((e) => current.items.some((x) => x.id === e.id)));
  assert.equal(
    buildLabs(
      current.items,
      current.items.filter((x) => x.kind === "card"),
    ).byLab.has(lab.id),
    false,
  );
  assert.equal(
    (await d.conn.query("SELECT version FROM workspace_entries WHERE owner='b' AND entry_key=$1", [lab.id])).rows[0].version,
    1,
  );
});
test("virtual legacy lab can be deleted without leaving its default activities behind", async (t) => {
  const { removeLabTree } = await import("../src/server/workspace/service.ts");
  const { looseLab, buildLabs } = await import("../src/shared/labs/labTree.ts");
  const { materialize } = await import("../src/shared/workspace/model.ts");
  const d = await testDatabase(t);
  assert.ok(
    await removeLabTree(d, "a", looseLab, { "card-gates": 0, "card-bits": 0 }),
  );
  const current = materialize(
    "",
    (await d.conn.query("SELECT entry_key as key,version,data FROM workspace_entries")).rows,
  );
  assert.equal(
    buildLabs(
      current.items,
      current.items.filter((x) => x.kind === "card"),
    ).byLab.has(looseLab),
    false,
  );
  assert.ok(current.items.some(e => e.id === "card-xor"));
  assert.equal((await d.conn.query("SELECT COUNT(*)::integer AS n FROM workspace_recovery")).rows[0].n, 2);
});

test("a folder of labs is deleted after its labs move out, and never with labs inside", async (t) => {
  const { newLab, newTopic, looseLab } = await import("../src/shared/labs/labTree.ts");
  const d = await testDatabase(t),
    folder = { ...newLab(), name: "Folder" },
    lab = newTopic(folder.id, "Kept");
  for (const e of [folder, lab]) await saveEntry(d, "a", e.id, 0, e);
  assert.equal(await saveEntry(d, "a", folder.id, 1, null), null);
  assert.equal((await saveEntry(d, "a", lab.id, 1, { ...lab, labId: looseLab })).entry.labId, looseLab);
  assert.deepEqual(await saveEntry(d, "a", folder.id, 1, null), { version: 2, entry: null });
});
