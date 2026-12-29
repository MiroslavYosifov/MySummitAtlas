import { test } from "node:test";
import assert from "node:assert/strict";
const { materialize, defaults, normalizeLink, simID, simAppID, simProject, projectStats, totals } = await import("../src/shared/workspace/model.ts");
import "tsx/esm";
const { requestSchema } = await import("../src/shared/contracts/workspace.ts");
const { seed } = await import("../src/server/plan/seed.ts");
const updated = (entry, key = entry.id) => requestSchema.safeParse({ entry, key, version: 0 }).success;

test("every starter entry round-trips through the write schema", () => {
  const data = defaults("Миро");
  for (const entry of data) assert.ok(updated(entry), entry.id);
  assert.equal(new Set(data.map((e) => e.id)).size, data.length);
  assert.equal(
    data.some((e) => e.id === simID),
    false,
  );
});
test("overrides, versions and removed favorites are isolated per workspace", () => {
  const original = defaults("A").find((e) => e.id === "app-github");
  const rows = [
    { key: original.id, data: null, version: 4 },
    { key: "profile", version: 2, data: JSON.stringify({ ...defaults("A")[0], name: "B" }) },
  ];
  const changed = materialize("A", rows),
    fresh = materialize("C", []);
  assert.equal(changed.items[0].name, "B");
  assert.equal(changed.versions[original.id], 4);
  assert.equal(
    changed.items.find((e) => e.id === original.id),
    undefined,
  );
  assert.equal(fresh.items[0].name, "C");
  assert.deepEqual(
    fresh.items.find((e) => e.id === original.id),
    original,
  );
});
test("planner progress always comes from the source snapshot, without copying private notes to task rows", () => {
  const snapshot = { plan: seed, revision: 0 };
  const project = simProject(snapshot, true);
  assert.equal(project.id, simID);
  assert.deepEqual(projectStats(project.todos), { done: 4, total: 20, percent: 20 });
  assert.equal(project.todos.filter((t) => t.status === "In progress").length, 3);
  assert.equal("notes" in project.todos[0], false);
  assert.equal(updated(project), false);
  assert.equal(updated(null, simID), false);
  assert.equal(updated(null, simAppID), false);
  assert.equal(updated(null, "profile"), false);
  assert.equal(updated({ ...defaults("")[1], id: simAppID, url: "https://example.com/" }), false);
});
test("external applications permit HTTPS, rejecting scripts, credentials and mismatched keys", () => {
  const app = defaults("M").find((e) => e.id === "app-github");
  assert.equal(normalizeLink("example.com/tools"), "https://example.com/tools");
  for (const url of [
    "javascript:alert(1)",
    "data:text/plain,abc",
    "http://example.com/",
    "https://user@example.com/",
    "",
    "/",
    "//evil.example/",
  ]) {
    assert.equal(updated({ ...app, url }), false, url);
  }
  assert.equal(updated(app, "app-other"), false);
  assert.equal(updated(app, "project-github"), false);
});
test("course progress is computed from checked topics and repeated IDs are rejected", () => {
  const course = defaults("M").find((e) => e.kind === "course");
  assert.deepEqual(totals([]), { done: 0, total: 0, percent: 0 });
  assert.equal(totals([{ done: true }, { done: true }, { done: false }]).percent, 67);
  assert.equal(updated({ ...course, lessons: [course.lessons[0], course.lessons[0]] }), false);
});

test("Hardware Lab is a removable learning favorite with the English hash route intact", () => {
  const id = "app-hardware-lab";
  const { items } = materialize("Миро", []);
  const app = items.find((e) => e.id === id);
  assert.equal(app.url, "https://hardware-lab-jt0w.onrender.com/#/en");
  assert.equal(app.group, "Обучение");
  assert.ok(app.star && updated(app));
  const saved = [{ key: id, version: 1, data: JSON.stringify({ ...app, star: false }) }];
  assert.equal(materialize("Миро", saved).items.find((e) => e.id === id).star, false);
  assert.equal(
    materialize("Миро", [{ key: id, version: 2, data: null }]).items.some((e) => e.id === id),
    false,
  );
});

test("Summit owns the root and old workspace links redirect without swallowing the fragment", async () => {
  const { legacyLocation } = await import("../src/server/legacy-location.ts");
  const route = (path, method = "GET") =>
    legacyLocation(new Request("https://example.test" + path, { method }));
  assert.equal(route("/"), null);
  assert.equal(route("/#engineering"), null);
  assert.equal(route("/workspace#labs"), "/");
  assert.equal(route("/workspace/#learning", "HEAD"), "/");
  assert.equal(route("/workspace?a=1#labs/topic-a~exercise"), "/?a=1");
  assert.equal(route("/?source=home"), null);
  assert.equal(route("/api/workspace"), null);
  assert.equal(route("/workspace", "POST"), null);
  assert.equal(route("/simulator-editor"), "/#engineering/project-sim");
});
test("old planner bookmarks open only the appropriate project tabs in Summit", async () => {
  const { legacyLocation } = await import("../src/server/legacy-location.ts");
  const route = (path) => legacyLocation(new Request("https://example.test" + path));
  for (const [q, detail] of [
    ["task=6", "~tasks~6"],
    ["decision=2", "~decisions~2"],
    ["view=roadmap", "~roadmap"],
    ["view=decisions", "~decisions"],
    ["view=lab", ""],
  ]) {
    const target = "/#engineering/project-sim" + detail;
    assert.equal(route("/?" + q), target);
    assert.equal(route("/simulator-editor/?" + q), target);
    assert.equal(route(target), null);
  }
});
test("new workspaces and old favorites never show a separate planner", () => {
  const old = { ...defaults("M")[1], id: simAppID, name: "SimPlan", icon: "sim" };
  assert.ok(!defaults("M").some((x) => x.id === simAppID));
  for (const url of ["/", "/simulator-editor"]) {
    const entry = { ...old, url };
    assert.ok(updated(entry));
    const saved = materialize("M", [{ key: simAppID, version: 7, data: JSON.stringify(entry) }]);
    assert.equal(saved.versions[simAppID], 7);
    assert.ok(!saved.items.some((x) => x.id === simAppID));
  }
  assert.ok(!updated({ ...old, url: "//example.com" }));
});
const { getPlanning, saveItem, dropItem, shiftPhase, withPlanning, withSimulationPlanning, collectDecisions } = await import("../src/client/projects/planning.ts");
test("independent projects can use the same local IDs and keep links through a save, reorder and removal", async () => {
  const base = {
    kind: "project",
    id: "project-first",
    url: "",
    name: "First",
    details: "",
    tone: "blue",
    pin: true,
    archived: false,
    date: "",
    todos: [],
  };
  const other = { ...base, id: "project-second", name: "Second" };
  assert.ok(updated(base));
  const ms = { title: "Phase A", summary: "", id: 1, date: "2027-01-01" };
  const decision = { title: "Choice", state: "Proposed", summary: "", id: 1, rationale: "Cost" };
  const first = saveItem(
    saveItem(saveItem(getPlanning(base), ms), { ...ms, id: 2, title: "Phase B" }),
    decision,
  );
  const second = withPlanning(other, saveItem(getPlanning(other), { ...decision, state: "Open" }));
  const task = {
    id: "item-1",
    title: "One",
    date: "",
    summary: "",
    status: "To do",
    priority: "Low",
    steps: [{ text: "Read", done: true }],
    notes: "Notes",
    milestone: 1,
    decision: 1,
  };
  const value = withPlanning({ ...base, todos: [task] }, shiftPhase(first, 1, -1));
  const saved = requestSchema.parse({ entry: value, key: value.id, version: 0 }).entry;
  assert.deepEqual(saved.todos, [task]);
  assert.deepEqual(
    saved.planning.milestones.map((m) => m.id),
    [2, 1],
  );
  assert.deepEqual(
    collectDecisions([saved, second]).map((d) => [d.project, d.state]),
    [
      [base.id, "Proposed"],
      [other.id, "Open"],
    ],
  );
  const changed = saveItem(saved.planning, { ...decision, state: "Accepted" });
  assert.equal(changed.nextDecision, 2);
  assert.equal(changed.decisions[0].state, "Accepted");
  const next = withPlanning(saved, dropItem(dropItem(changed, "milestone", 1), "decision", 1));
  assert.ok(updated(next));
  assert.deepEqual(next.todos, [{ ...task, milestone: 0, decision: 0 }]);
  assert.ok(!updated({ ...next, todos: [task] }));
  assert.equal(second.planning.decisions[0].state, "Open");
  assert.equal(getPlanning(base).milestones.length, 0);
  const { archive } = await import("../src/server/recovery/archive.ts");
  const restored = archive.parse({ workspace: [saved, second] });
  assert.deepEqual(restored.workspace, [saved, second]);
});
test("existing simulation project preserves original task details and storage settings", async () => {
  const { planSchema: schema } = await import("../src/shared/contracts/plan.ts");
  const planning = getPlanning(simProject({ plan: seed, revision: 0 }, true));
  assert.deepEqual(planning.milestones, seed.milestones);
  assert.deepEqual(planning.decisions, seed.decisions);
  const changed = withSimulationPlanning(seed, shiftPhase(planning, 0, 1));
  assert.deepEqual(changed.tasks, seed.tasks);
  assert.deepEqual(changed.lab, seed.lab);
  assert.ok(schema.safeParse({ revision: 2, plan: changed }).success);
});

test("engineering library records resolve to their own project and preserve legacy links", async () => {
  const { projectRecordOwner, projectRecordPath, projectRecords } = await import("../src/client/projects/recordLinks.ts");
  const { card } = await import("../src/shared/workspace/catalog.ts");
  const { requestSchema } = await import("../src/shared/contracts/workspace.ts");
  const sim = { id: "project-sim" }, other = { id: "project-hardware" };
  const projects = [sim, other];
  const old = card("card-format", "decision", "Record format");
  const doc = { ...card("card-hardware", "doc", "Hardware docs"), projectId: other.id };
  const unnamed = card("card-legacy", "doc", "Old document");
  const graph = { kind:"graph", id:"graph-links", pairs:[[other.id, old.id], [sim.id, doc.id]] };
  assert.equal(projectRecordOwner(old, projects, graph), other);
  assert.equal(projectRecordOwner(doc, projects, graph), other);
  assert.equal(projectRecordOwner(unnamed, projects, graph), sim);
  assert.deepEqual(projectRecords([old, doc, unnamed], sim, projects, graph, "doc"), [unnamed]);
  assert.deepEqual(projectRecords([old, doc, unnamed], other, projects, graph, "doc"), [doc]);
  assert.equal(projectRecordPath(other.id, "doc", doc.id), "project-hardware~documentation~card-hardware");
  assert.equal(requestSchema.parse({ version: 1, key: doc.id, entry: doc }).entry.projectId, other.id);
});
