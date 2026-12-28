import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./postgres.mjs";
const { handleShare } = await import("../src/server/sharing/handler.ts");
const { handleLab } = await import("../src/server/labs/handler.ts");
const { initializeTutorial } = await import("../src/server/workspace/initialize-tutorial.ts");
const { saveEntry, removeLabTree } = await import("../src/server/workspace/service.ts");
const { MEMBER_LIMIT, LIMIT } = await import("../src/shared/labs/types.ts");

const origin = "https://summit.example";
function post(path, body, from = origin) {
  return new Request(origin + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: from },
    body: JSON.stringify(body),
  });
}
async function call(db, owner, body, from) {
  const r = await handleShare(post("/api/share", body, from), db, async () => owner);
  assert.match(r.headers.get("cache-control"), /no-store/);
  return { status: r.status, ...(await r.json()) };
}
const publish = (target, previous = null) => ({ op: "publish", target, previous });
const view = (token) => ({ op: "view", token });
const project = {
  kind: "project",
  id: "project-a",
  name: "Team",
  details: "Overview",
  tone: "blue",
  date: "",
  pin: false,
  archived: false,
  url: "https://private.example",
  todos: [
    {
      id: "task-a",
      title: "Build",
      status: "In progress",
      summary: "Description",
      priority: "Low",
      date: "",
      steps: [{ text: "Read", done: true }],
      notes: "private task",
      lessonRef: undefined,
    },
  ],
};

test("Project links are explicit, owner-only snapshots. Anonymous reads are scoped and revocable", async (t) => {
  const db = await testDatabase(t);
  const key = project.id;
  await saveEntry(db, "one", key, 0, project);
  assert.equal((await call(db, null, publish(key))).status, 401);
  assert.equal((await call(db, "one", publish(key), "https://other.invalid")).status, 403);
  assert.equal((await call(db, "two", publish(key))).status, 404);
  assert.equal((await call(db, "one", publish("profile"))).status, 400);
  const { token } = await call(db, "one", publish(key));
  assert.ok(token);
  assert.equal((await call(db, "one", { op: "status", target: key })).token, token);
  assert.equal((await call(db, "two", { op: "status", target: key })).token, null);
  const before = await call(db, null, view(token));
  assert.equal(before.tasks[0].steps[0].text, "Read");
  assert.doesNotMatch(JSON.stringify(before), /private|owner|lessonRef/);
  assert.equal((await call(db, "two", { op: "revoke", target: key, token })).status, 409);
  await saveEntry(db, "one", key, 1, { ...project, name: "Changed" });
  assert.equal((await call(db, null, view(token))).name, "Team");
  assert.equal((await call(db, "one", publish(key, token))).token, token);
  assert.equal((await call(db, null, view(token))).name, "Changed");
  await call(db, "one", { op: "revoke", target: key, token });
  assert.equal((await call(db, null, view(token))).status, 404);
  const next = await call(db, "one", publish(key));
  assert.notEqual(next.token, token);
  await saveEntry(db, "one", key, 2, null);
  assert.equal((await call(db, null, view(next.token))).status, 404);
});
test("A shared lab includes selected canvas versions, never exercises, chat, results or sibling records", async (t) => {
  const db = await testDatabase(t);
  await initializeTutorial(db, "one", "en", true, "PRIVATE");
  const key = "topic-summit-octopus-anatomy";
  const {
    rows: [row],
  } = await db.conn.query("select data from summit.lab_canvases where card='card-summit-octopus-anatomy'");
  const history = JSON.parse(row.data);
  history.turns = [{ prompt: "PRIVATE conversation" }];
  history.currentVersion = 1;
  history.versions.push({ n: 2, source: "PRIVATE source" });
  await db.conn.query("update summit.lab_canvases set data=$1 where card='card-summit-octopus-anatomy'", [JSON.stringify(history)]);
  await db.conn.query(
    "update summit.workspace_entries set data=jsonb_set(data::jsonb,'{results}','[\"wrong\"]'::jsonb)::text where entry_key='card-summit-octopus-anatomy-practice'",
  );
  await initializeTutorial(db, "two", "ko", true, "");
  const { token } = await call(db, "one", publish(key));
  const item = await call(db, null, view(token));
  assert.equal(item.kind, "lab");
  assert.equal(item.theory, undefined);
  assert.equal(item.simulations[0].canvases.length, 1);
  assert.equal(item.simulations[0].canvases[0].source, history.versions[0].source);
  assert.equal(item.exercises, undefined);
  assert.doesNotMatch(JSON.stringify(item), /PRIVATE|"results":|"turns":|lessonRef|Four word pairs|What did the arms sense/);
  await removeLabTree(db, "one", key, { [key]: 1, "card-summit-octopus-anatomy": 1 });
  assert.equal((await call(db, null, view(token))).status, 404);
});
test("Only authenticated viewers spend their own budget, and shared edits are transient", async (t) => {
  const db = await testDatabase(t);
  await initializeTutorial(db, "one", "en", true, "");
  const target = "topic-summit-octopus-anatomy";
  const { token } = await call(db, "one", publish(target));
  const source = await call(db, null, view(token));
  const settings = { DB: db, OPENAI_API_KEY: "testing", LABS_OWNER_EMAIL: "owner@example.test" };
  const reader = { userId: "two", email: "reader@example.test" };
  const owner = { userId: "one", email: settings.LABS_OWNER_EMAIL };
  let calls = 0;
  const provider = async () => {
    calls++;
    return Response.json({
      status: "completed",
      usage: { input_tokens: 1000, output_tokens: 500 },
      output: [
        {
          type: "message",
          content: [
            { type: "output_text", text: JSON.stringify({ reply: "Done", source: "<p>Preview</p>" }) },
          ],
        },
      ],
    });
  };
  const act = async (user, fields = {}) =>
    handleLab(
      post("/api/labs", {
        op: "shared",
        token,
        mode: "edit",
        request: crypto.randomUUID(),
        language: "en",
        canvas: { simulation: 0, index: 0 },
        prompt: "Change the example",
        ...fields,
      }),
      user,
      settings,
      provider,
    );
  assert.equal((await act(null)).status, 401);
  assert.equal((await act(reader, { token: crypto.randomUUID() })).status, 404);
  assert.equal((await act(reader, { limit: LIMIT })).status, 400);
  assert.equal((await act(reader, { canvas: { simulation: 1, index: 0 } })).status, 404);
  assert.equal(calls, 0);
  const request = crypto.randomUUID();
  const r = await (await act(reader, { canvas: { simulation: 0, index: 0 }, request })).json();
  assert.equal(r.source, "<p>Preview</p>");
  assert.equal(r.usage.limit, MEMBER_LIMIT);
  assert.equal(r.usage.spent, 7000);
  assert.equal((await act(reader, { request })).status, 409);
  assert.deepEqual(await call(db, null, view(token)), source);
  assert.equal((await db.conn.query("select owner from summit.lab_usage")).rows[0].owner, "two");
  assert.equal((await db.conn.query("select revision from summit.lab_canvases")).rows[0].revision, 1);
  await db.conn.query("UPDATE summit.lab_usage SET cost=$1", [MEMBER_LIMIT - 1]);
  assert.equal((await act(reader, { mode: "ask" })).status, 429);
  // Switching to a private lesson must not create another monthly budget.
  const lesson = await handleLab(
    post("/api/labs", {
      op: "lesson",
      language: "en",
      request: crypto.randomUUID(),
      input: { task: "questions", source: "Three bits", formats: ["single"], focus: "", goal: "mixed" },
    }),
    reader,
    settings,
    provider,
  );
  assert.equal(lesson.status, 429);
  assert.equal(calls, 1);
  const reply = await (await act(owner, { mode: "ask" })).json();
  assert.equal(reply.reply, "Done");
  assert.equal(reply.source, undefined);
  assert.equal(reply.usage.limit, LIMIT);
  await call(db, "one", { op: "revoke", target, token });
  assert.equal((await act(owner)).status, 404);
  assert.equal(calls, 2);
});
