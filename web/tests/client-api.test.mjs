import "tsx/esm";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
const { ApiFailure, call } = await import("../src/client/api/http.ts");
const labs = await import("../src/client/api/labs.ts");
const recovery = await import("../src/client/api/recovery.ts");
const workspace = await import("../src/client/api/workspace.ts");
const { applyEntry, applyPlan, applyRemoval, applySync } = await import("../src/client/core/workspaceState.ts");
const { card } = await import("../src/shared/workspace/catalog.ts");
const { emptyPlan } = await import("../src/shared/plan/model.ts");

const realFetch = globalThis.fetch;
afterEach(() => (globalThis.fetch = realFetch));
function answer(...responses) {
  const sent = [];
  globalThis.fetch = async (url, init) => {
    sent.push({ url: String(url), method: init.method, body: init.body && JSON.parse(init.body) });
    return responses.shift();
  };
  return sent;
}
const json = (body, status = 200) => Response.json(body, { status });
const code = (expected) => (error) => error instanceof ApiFailure && error.code === expected;

test("A refused request has a code, also when the host answers instead of the app", async () => {
  answer(json({ code: "capacity", error: "Няма място." }, 409));
  await assert.rejects(call("/x"), (error) => code("capacity")(error) && error.text === "Няма място.");
  answer(new Response("Request Entity Too Large", { status: 413 }));
  await assert.rejects(call("/x"), code("too_large"));
  answer(new Response("<html>", { status: 502 }));
  await assert.rejects(call("/x"), code("server_error"));
  answer(json({ code: "toString" }, 401));
  await assert.rejects(call("/x"), code("sign_in_required"));
  globalThis.fetch = async () => {
    throw TypeError("offline");
  };
  await assert.rejects(call("/x"), (error) => !(error instanceof ApiFailure));
});

test("Sync reports that nothing changed", async () => {
  const sent = answer(new Response(null, { status: 204 }));
  assert.equal(await workspace.syncWorkspace({ account: "a", revision: 1, versions: {} }), null);
  assert.equal(sent[0].method, "POST");
});

const target = { card: "card-a", canvas: "00000000-0000-4000-8000-000000000000", revision: 1 };
const chat = (onText) =>
  labs.sendChat({ op: "send", ...target, prompt: "p", mode: "ask", request: target.canvas }, undefined, onText);
function streamed(...chunks) {
  const bytes = new TextEncoder().encode(chunks.join(""));
  const parts = [];
  // Small pieces split both the lines and the Cyrillic letters.
  for (let i = 0; i < bytes.length; i += 7) parts.push(bytes.slice(i, i + 7));
  const body = new ReadableStream({
    pull(controller) {
      const next = parts.shift();
      if (next) controller.enqueue(next);
      else controller.close();
    },
  });
  return new Response(body, { headers: { "content-type": "text/event-stream; charset=utf-8" } });
}
const event = (data) => "data: " + JSON.stringify(data) + "\n\n";

test("The chat shows text while it arrives and ends with the canvas", async () => {
  let text = "";
  answer(streamed(event({ text: "Здра" }), event({ text: "вей" }), event({ result: { card: "card-a", items: [] } })));
  const state = await chat((part) => (text += part));
  assert.equal(text, "Здравей");
  assert.equal(state.card, "card-a");
});

test("A chat that fails or stops halfway is reported", async () => {
  answer(streamed(event({ text: "x" }), event({ result: { error: "Лимит.", code: "ai_budget" } })));
  await assert.rejects(chat(), /Лимит\./);
  answer(streamed(event({ text: "x" })));
  await assert.rejects(chat(), /Непълен отговор/);
  answer(json({ error: "Влез отново.", code: "sign_in_required" }, 401));
  await assert.rejects(chat(), (error) => labs.labMessage(error) === "Влез отново.");
});

test("Recovery explains failures and cleans up a failed upload", async () => {
  answer(json({ code: "invalid_request" }, 400));
  await assert.rejects(recovery.restoreArchive({}, "1"), /Невалиден архив/);
  const file = new File([new Uint8Array(5_000_000)], "a.json");
  const sent = [];
  globalThis.fetch = async (url, init) => {
    sent.push([String(url), init.method, typeof init.body === "string" ? JSON.parse(init.body).op : "file"]);
    if (url === "https://storage.example/up") return new Response(null, { status: 500 });
    return json({ id: target.canvas, url: "https://storage.example/up" });
  };
  await assert.rejects(recovery.restoreFile(file, { workspace: [] }, "1", false), /Неуспешна връзка/);
  assert.deepEqual(sent.map((s) => s[2]), ["stageArchive", "file", "discardArchive"]);
});

test("Answers from the server are merged without changing the previous state", () => {
  const a = card("card-a", "note", "A");
  const exercise = { ...card("card-e", "exercise", "E"), topicId: "topic-a" };
  const state = {
    account: "x",
    snapshot: { plan: emptyPlan(), revision: 1 },
    library: { items: [a, exercise], versions: { "card-a": 1 } },
  };
  const before = structuredClone(state);
  const saved = applyEntry(state, "card-a", { entry: { ...a, name: "B" }, version: 2 });
  assert.deepEqual(saved.library.items.map((e) => e.name), ["B", "E"]);
  assert.equal(saved.library.versions["card-a"], 2);
  assert.equal(applyEntry(state, "card-a", { entry: null, version: 2 }).library.items.length, 1);
  const synced = applySync(state, {
    rows: [{ key: "card-a", version: 3, data: null }, { key: "card-c", version: 1, data: card("card-c", "note", "C") }],
  });
  assert.deepEqual(synced.library.items.map((e) => e.id), ["card-e", "card-c"]);
  assert.equal(synced.snapshot, state.snapshot);
  assert.equal(applySync(state, { full: saved }), saved);
  const removed = applyRemoval(state, { "topic-a": 2, "card-a": 2 });
  assert.deepEqual(removed.library.items.map((e) => [e.id, e.topicId]), [["card-e", undefined]]);
  assert.equal(applyPlan(state, { ...emptyPlan(), name: "P" }, { revision: 2, createdAt: 5 }).snapshot.plan.createdAt, 5);
  assert.deepEqual(state, before);
});
