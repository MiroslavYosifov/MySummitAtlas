import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
const { saveEntry, savePlan } = await import("../app/api/recovery/storage.ts");
const { restore, stamp, archive } = await import("../app/api/recovery/archive.ts");
const { defaults } = await import("../app/workspace/model.ts");
const { seed } = await import("../app/seed.ts");
const { card } = await import("../app/workspace/catalog.ts");
const { makePayload, parseGeneration } = await import("../app/api/labs/ai.ts");
const { collect } = await import("../app/api/labs/stream.ts");
const { nextDate } = await import("../app/workspace/Schedule.tsx");
const { record } = await import("../app/workspace/Study.tsx");
function db() {
  const conn = new DatabaseSync(":memory:");
  for (const file of readdirSync("drizzle")
    .filter((x) => x.endsWith(".sql"))
    .sort())
    conn.exec(readFileSync("drizzle/" + file, "utf8"));
  return {
    conn,
    prepare(sql) {
      const stmt = conn.prepare(sql);
      return {
        bind(...args) {
          const bind = sql.includes("?1")
            ? [Object.fromEntries(args.map((a, i) => [String(i + 1), a]))]
            : args;
          return {
            first: () => stmt.get(...bind),
            all: () => ({ results: stmt.all(...bind) }),
            run: () => ({ meta: stmt.run(...bind) }),
          };
        },
      };
    },
    batch(items) {
      conn.exec("BEGIN");
      try {
        const results = items.map((x) => x.run());
        conn.exec("COMMIT");
        return results;
      } catch (e) {
        conn.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
test("history is scoped, versioned and captured only for successful writes", async () => {
  const d = db(),
    note = card("card-test", "note", "My note", "before");
  await saveEntry(d, "a", note.id, 0, note);
  await saveEntry(d, "a", note.id, 1, { ...note, details: "after" });
  assert.equal(await saveEntry(d, "a", note.id, 1, null), null);
  await saveEntry(d, "a", note.id, 2, null);
  await saveEntry(d, "a", "card-gates", 0, null);
  await savePlan(d, "a", 0, { ...seed, tasks: seed.tasks.slice(1) });
  const rows = d.conn.prepare("select * from workspace_recovery order by rowid").all();
  assert.deepEqual(
    rows.map((x) => x.kind),
    ["version", "trash", "trash", "task"],
  );
  assert.equal(JSON.parse(rows[1].data).details, "after");
  assert.equal(JSON.parse(rows[3].data)[0].title, seed.tasks[0].title);
  assert.ok(rows.every((x) => x.owner === "a"));
});
test("archive covers starter data, preserves billing and rejects conflicts or invalid code", async () => {
  const d = db(),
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
  d.conn.exec("INSERT INTO lab_usage VALUES('a','2026-12','id',1,'done',200)");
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
  assert.equal(d.conn.prepare("SELECT cost FROM lab_usage").get().cost, 200);
  assert.equal(d.conn.prepare("SELECT COUNT(*) AS n FROM lab_canvases WHERE owner='b'").get().n, 0);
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
test("lab hierarchy survives backup and moves without re-keying the canvas; no cross-user writes or non-empty deletes", async () => {
  const { newLab, newTopic } = await import("../app/workspace/labTree.ts");
  const d = db(),
    lab = { ...newLab(), name: "System Design" },
    first = newTopic(lab.id, "Routing"),
    second = newTopic(lab.id, "Rate limits");
  const a = { ...card("card-client", "simulator", "Requests"), topicId: first.id };
  assert.equal(await saveEntry(d, "a", first.id, 0, first), null);
  for (const entry of [lab, first, second, a])
    assert.deepEqual(await saveEntry(d, "a", entry.id, 0, entry), { version: 1 });
  assert.equal(await saveEntry(d, "b", first.id, 0, first), null);
  assert.equal(await saveEntry(d, "b", a.id, 0, a), null);
  d.conn
    .prepare(
      "INSERT INTO lab_canvases(owner,card,canvas,title,revision,data,updated) VALUES(?,?,?,?,1,?,1)",
    )
    .run(
      "a",
      a.id,
      "canvas-1",
      "Test",
      JSON.stringify({ turns: [{ reply: "OK" }], versions: [{ n: 2 }] }),
    );
  assert.equal(await saveEntry(d, "a", lab.id, 1, null), null);
  assert.equal(await saveEntry(d, "a", first.id, 1, null), null);
  assert.equal(d.conn.prepare("SELECT COUNT(*) AS n FROM workspace_recovery").get().n, 0);
  const moved = { ...a, topicId: second.id };
  assert.deepEqual(await saveEntry(d, "a", a.id, 1, moved), { version: 2 });
  assert.deepEqual(await saveEntry(d, "a", first.id, 1, null), { version: 2 });
  assert.equal(await saveEntry(d, "a", a.id, 2, a), null);
  const current = d.conn
    .prepare(
      "SELECT c.data FROM workspace_entries w JOIN lab_canvases c ON c.owner=w.owner AND w.entry_key=c.card WHERE json_extract(w.data,'$.topicId')=? AND w.owner='a'",
    )
    .get(second.id);
  assert.equal(JSON.parse(current.data).turns[0].reply, "OK");
  const parsed = archive.safeParse({ workspace: [lab, second, moved] });
  assert.ok(parsed.success);
  assert.equal(parsed.data.workspace[2].topicId, second.id);
  assert.equal(parsed.data.workspace[1].labId, lab.id);
  assert.equal(
    d.conn.prepare("SELECT COUNT(*) AS n FROM workspace_recovery WHERE kind='trash'").get().n,
    1,
  );
});
test("archive and version history retain topic theory and independent question pairs", async () => {
  const { newLab, newTopic } = await import("../app/workspace/labTree.ts");
  const d = db(),
    lab = { ...newLab(), name: "System design" },
    topic = { ...newTopic(lab.id, "Caching"), theory: "## LRU\nKeep recent keys." };
  const activity = {
    ...card("card-review", "exercise", "Review", "First?", "A"),
    topicId: topic.id,
    moreQuestions: [{ question: "Second?", answer: "B" }],
  };
  const parsed = archive.parse({ workspace: [lab, topic, activity] });
  for (const row of parsed.workspace)
    assert.deepEqual(await saveEntry(d, "a", row.id, 0, row), { version: 1 });
  const read = (id) =>
    JSON.parse(
      d.conn.prepare("select data from workspace_entries where owner='a' and entry_key=?").get(id)
        .data,
    );
  assert.equal(read(topic.id).theory, topic.theory);
  assert.deepEqual(read(activity.id).moreQuestions, activity.moreQuestions);
  const updated = { ...activity, moreQuestions: [{ question: "Next?", answer: "C" }] };
  assert.deepEqual(await saveEntry(d, "a", activity.id, 1, updated), { version: 2 });
  assert.deepEqual(
    JSON.parse(
      d.conn
        .prepare("select data from workspace_recovery where owner='a' and ref=? and kind='version'")
        .get(activity.id).data,
    ).moreQuestions,
    activity.moreQuestions,
  );
  assert.equal(await saveEntry(d, "a", activity.id, 1, activity), null);
  assert.deepEqual(read(activity.id).moreQuestions, updated.moreQuestions);
});

test("learning topics can link existing labs and notes without moving or deleting records", async () => {
  const { lessonLinkIds, updateLessonLinks } = await import("../app/workspace/Study.tsx");
  const { requestSchema } = await import("../app/workspace/validation.ts");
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

test("confirmed tree deletion is atomic, scoped, recoverable and rejects unseen children", async () => {
  const { removeLabTree } = await import("../app/api/recovery/storage.ts");
  const { newLab, newTopic, buildLabs } = await import("../app/workspace/labTree.ts");
  const { materialize } = await import("../app/workspace/model.ts");
  const d = db(),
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
  d.conn
    .prepare("INSERT INTO lab_canvases VALUES(?,?,?,?,?,?,?)")
    .run(
      "a",
      sim.id,
      "canvas-1",
      "Test",
      1,
      JSON.stringify({ turns: [], versions: [{ n: 1 }] }),
      1,
    );
  const versions = (...items) => Object.fromEntries(items.map((e) => [e.id, 1]));
  const state = () =>
    materialize(
      "",
      d.conn
        .prepare("SELECT entry_key as key,version,data FROM workspace_entries WHERE owner='a'")
        .all(),
    );
  assert.equal(await removeLabTree(d, "a", first.id, versions(first, sim)), null);
  assert.equal(await removeLabTree(d, "a", first.id, versions(first, sim, exercise, note)), null);
  assert.equal(
    await removeLabTree(d, "a", first.id, { ...versions(first, sim, exercise), [sim.id]: 0 }),
    null,
  );
  const originalBatch = d.batch;
  d.batch = (ops) => {
    d.conn
      .prepare("UPDATE workspace_entries SET version=version+1 WHERE owner='a' AND entry_key=?")
      .run(exercise.id);
    return originalBatch(ops);
  };
  assert.equal(await removeLabTree(d, "a", first.id, versions(first, sim, exercise)), null);
  d.batch = originalBatch;
  assert.equal(d.conn.prepare("SELECT COUNT(*) AS n FROM workspace_recovery").get().n, 0);
  assert.deepEqual(
    await removeLabTree(d, "a", first.id, { ...versions(first, sim), [exercise.id]: 2 }),
    { [first.id]: 2, [sim.id]: 2, [exercise.id]: 3 },
  );
  let current = state();
  assert.ok(
    [lab, other, second, outside, note].every((e) => current.items.some((x) => x.id === e.id)),
  );
  assert.ok([first, sim, exercise].every((e) => !current.items.some((x) => x.id === e.id)));
  const trash = d.conn.prepare("SELECT ref,data FROM workspace_recovery WHERE owner='a'").all();
  assert.equal(trash.length, 3);
  assert.equal(JSON.parse(trash.find((x) => x.ref === first.id).data).theory, "Retain theory");
  assert.equal(
    d.conn.prepare("SELECT COUNT(*) AS n FROM lab_canvases WHERE owner='a' AND card=?").get(sim.id)
      .n,
    1,
  );
  assert.ok(await saveEntry(d, "a", first.id, 2, first));
  assert.ok(await saveEntry(d, "a", sim.id, 2, sim));
  assert.ok(await saveEntry(d, "a", exercise.id, 3, exercise));
  current = state();
  const expected = Object.fromEntries(
    [lab, first, second, sim, exercise].map((e) => [e.id, current.versions[e.id]]),
  );
  assert.ok(await removeLabTree(d, "a", lab.id, expected));
  current = state();
  assert.ok([other, outside, note].every((e) => current.items.some((x) => x.id === e.id)));
  assert.equal(
    buildLabs(
      current.items,
      current.items.filter((x) => x.kind === "card"),
    ).byLab.has(lab.id),
    false,
  );
  assert.equal(
    d.conn
      .prepare("SELECT version FROM workspace_entries WHERE owner='b' AND entry_key=?")
      .get(lab.id).version,
    1,
  );
});
test("virtual legacy lab can be deleted without leaving its default activities behind", async () => {
  const { removeLabTree } = await import("../app/api/recovery/storage.ts");
  const { looseLab, buildLabs } = await import("../app/workspace/labTree.ts");
  const { materialize } = await import("../app/workspace/model.ts");
  const d = db();
  assert.ok(
    await removeLabTree(d, "a", looseLab, { "card-gates": 0, "card-bits": 0, "card-xor": 0 }),
  );
  const current = materialize(
    "",
    d.conn.prepare("SELECT entry_key as key,version,data FROM workspace_entries").all(),
  );
  assert.equal(
    buildLabs(
      current.items,
      current.items.filter((x) => x.kind === "card"),
    ).byLab.has(looseLab),
    false,
  );
  assert.equal(d.conn.prepare("SELECT COUNT(*) AS n FROM workspace_recovery").get().n, 3);
});
