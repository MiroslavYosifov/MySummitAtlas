import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./postgres.mjs";
const { budgetFor } = await import("../src/server/ai/budget.ts");
const { startTask } = await import("../src/server/ai/run.ts");
const { openai } = await import("../src/server/ai/openai.ts");
const { features } = await import("../src/server/ai/features.ts");
const { MEMBER_LIMIT } = await import("../src/shared/labs/types.ts");

const user = { userId: "one", email: "one@example.invalid" };
const signal = new AbortController().signal;
const prompt = {};
const provider = (generate, reserve = 1000) => ({
  prepare: () => ({ model: "any", body: "{}", stream: false, reserve }),
  generate,
  check: async () => "available",
});
const answer = (cost) => async () => ({ reply: { cost, error: null, text: "ok" } });
const task = {
  prompt,
  async finish(reply, settle) {
    await settle(reply.cost);
    return reply.text;
  },
};
const refused = (status) => (error) => error.name === "Error" && error.status === status;

test("A new AI feature works with any provider and shares the account budget", async (t) => {
  const db = await testDatabase(t);
  const budget = budgetFor(db, user, "owner@example.invalid");
  const run = await startTask(provider(answer(40)), budget, "a", task);
  assert.equal((await budget.usage()).held, 1000);
  assert.equal(await run(signal), "ok");
  const { spent, held, limit } = await budget.usage();
  assert.deepEqual([spent, held, limit], [40, 0, MEMBER_LIMIT]);
});

test("Repeated, concurrent and unaffordable requests never reach the provider", async (t) => {
  const db = await testDatabase(t);
  const budget = budgetFor(db, user);
  const started = await Promise.allSettled(
    ["a", "b"].map((id) => startTask(provider(answer(40)), budget, id, task)),
  );
  assert.deepEqual(started.map((x) => x.status).sort(), ["fulfilled", "rejected"]);
  const winner = started.findIndex((x) => x.status === "fulfilled");
  assert.equal(started[1 - winner].reason.status, 409);
  await started[winner].value(signal);
  await assert.rejects(startTask(provider(answer(1)), budget, ["a", "b"][winner], task), refused(409));
  await assert.rejects(startTask(provider(answer(1), MEMBER_LIMIT), budget, "c", task), refused(429));
});

test("A failed request keeps its reservation only when the cost is unknown", async (t) => {
  const db = await testDatabase(t);
  const budget = budgetFor(db, user);
  const attempt = async (send, id) => {
    const real = openai("key", send);
    const fake = provider(real.generate);
    await assert.rejects((await startTask(fake, budget, id, task))(signal), (e) => e.status >= 500 || e.status === 429);
    return (await budget.usage()).held;
  };
  assert.equal(await attempt(async () => Response.json({}, { status: 429 }), "a"), 0);
  assert.equal(await attempt(async () => Response.json({}, { status: 503 }), "b"), 1000);
  assert.equal(await attempt(async () => { throw Error("network"); }, "c"), 2000);
});

test("Every registered feature checks its own request", () => {
  for (const [op, { action }] of Object.entries(features)) assert.equal(action.safeParse({ op }).success, false, op);
});

test("A streamed canvas reply sends progress, then the saved canvas. A refusal keeps its own status", async (t) => {
  const db = await testDatabase(t);
  const { handleLab } = await import("../src/server/labs/handler.ts");
  const settings = { DB: db, OPENAI_API_KEY: "key", LABS_OWNER_EMAIL: "owner@example.invalid" };
  const text = JSON.stringify({ reply: "Готово", source: "<h1>Нов</h1>" });
  const events = [
    { type: "response.output_text.delta", delta: text },
    {
      type: "response.completed",
      response: {
        status: "completed",
        usage: { input_tokens: 10, output_tokens: 5 },
        output: [{ type: "message", content: [{ type: "output_text", text }] }],
      },
    },
  ];
  const send = async () =>
    new Response(events.map((e) => "data: " + JSON.stringify(e) + "\n\n").join(""), {
      headers: { "content-type": "text/event-stream" },
    });
  const call = (body) =>
    handleLab(
      new Request("https://summit.example/api/labs", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://summit.example" },
        body: JSON.stringify(body),
      }),
      user,
      settings,
      send,
    );
  const target = { card: "card-gates", canvas: crypto.randomUUID() };
  assert.equal((await call({ ...target, op: "create", revision: 0, title: "A" })).status, 200);
  const ask = { ...target, op: "send", mode: "edit", prompt: "Направи", stream: true, request: crypto.randomUUID() };
  const response = await call({ ...ask, revision: 1 });
  assert.match(response.headers.get("content-type"), /event-stream/);
  const messages = (await response.text()).trim().split("\n\n").map((x) => JSON.parse(x.slice(5)));
  assert.equal(messages[0].text, "Готово");
  assert.equal(messages.at(-1).result.active.versions[0].source, "<h1>Нов</h1>");
  assert.equal(messages.at(-1).result.active.revision, 2);
  const stale = await call({ ...ask, revision: 1, request: crypto.randomUUID() });
  assert.equal(stale.status, 409);
  assert.match(stale.headers.get("content-type"), /json/);
});
