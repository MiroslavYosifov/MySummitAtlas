import "tsx/esm";
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

delete process.env.SUPABASE_URL;
delete process.env.DATABASE_URL;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    return next(specifier === "next/headers" ? "next/headers.js" : specifier, context);
  },
});
const { errorStatus } = await import("../src/shared/contracts/errors.ts");
const { recoverySchema } = await import("../src/shared/contracts/recovery.ts");
const { requestSchema, syncSchema } = await import("../src/shared/contracts/workspace.ts");
const { failure } = await import("../src/server/http/respond.ts");
const { eventStream } = await import("../src/server/http/event-stream.ts");
const { Refusal } = await import("../src/server/refusal.ts");
const { cardKinds, kinds, groups, labels, statuses, parent, card, hasChecklist } = await import(
  "../src/shared/workspace/catalog.ts"
);
const workspace = await import("../src/server/workspace/api.ts");
const plan = await import("../src/server/plan/api.ts");
const recovery = await import("../src/server/recovery/api.ts");
const { handleLab } = await import("../src/server/labs/handler.ts");
const { handleShare } = await import("../src/server/sharing/handler.ts");

const origin = "https://summit.example";
const post = (headers = {}, body = "{}", method = "POST") =>
  new Request(origin + "/api/test", {
    method,
    headers: { "content-type": "application/json", origin, ...headers },
    body,
  });
const never = () => assert.fail("The database was reached");
const db = { execute: never, transaction: never };
const visitor = { userId: "visitor", email: "visitor@example.invalid" };

test("Every API reports the same code for the same failure", async () => {
  const apis = {
    sync: (h) => workspace.POST(post(h)),
    save: (h) => workspace.PUT(post(h, "{}", "PUT")),
    plan: (h) => plan.PUT(post(h, "{}", "PUT")),
    recovery: (h) => recovery.POST(post(h)),
    labs: (h) => handleLab(post(h), h.origin ? visitor : null, { DB: db }),
    sharing: (h) => handleShare(post(h, '{"op":"status","target":"project-a"}'), db, async () => null),
  };
  for (const [name, send] of Object.entries(apis)) {
    for (const [headers, code] of [[{ origin: "https://other.invalid" }, "request_refused"], [{}, "sign_in_required"]]) {
      const response = await send(headers);
      assert.equal(response.status, errorStatus[code], name);
      assert.equal((await response.json()).code, code, name);
    }
  }
});

test("A failure keeps its text next to the code", async () => {
  const response = failure("conflict", "Обнови данните.");
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), { error: "Обнови данните.", code: "conflict" });
  assert.deepEqual(await failure("not_found").json(), { code: "not_found" });
  assert.equal(new Refusal("ai_budget", "x").status, 429);
});

test("A stream that breaks ends with a code, because its status was already sent", async () => {
  const text = await eventStream(async () => {
    throw Error("broken");
  }).text();
  assert.equal(JSON.parse(text.replace("data: ", "")).result.code, "ai_interrupted");
});

test("Lists, names and rules for cards come from one table", () => {
  assert.deepEqual(Object.keys(cardKinds), kinds);
  assert.deepEqual(Object.values(groups).flat().sort(), [...kinds].sort());
  for (const kind of kinds) {
    assert.ok(groups[parent(kind)].includes(kind));
    assert.deepEqual(labels[kind], [...cardKinds[kind].names, cardKinds[kind].tone]);
    const entry = { ...card("card-a", kind, "A"), id: "card-a" };
    const save = (status) => requestSchema.safeParse({ key: "card-a", version: 0, entry: { ...entry, status } }).success;
    const count = statuses[kind]?.length ?? 1;
    assert.equal(save(count - 1), true, kind);
    assert.equal(save(count), false, kind);
  }
  assert.deepEqual(kinds.filter(hasChecklist), ["exercise", "goal", "plan"]);
});

test("Recovery accepts only complete requests", () => {
  const id = "00000000-0000-4000-8000-000000000000";
  const valid = (request) => recoverySchema.safeParse(request).success;
  assert.equal(valid({ op: "restore", archive: {}, stamp: "1:2:3" }), true);
  assert.equal(valid({ op: "restore", archive: {} }), false);
  assert.equal(valid({ op: "restoreArchive", id, stamp: "1" }), true);
  assert.equal(valid({ op: "restoreArchive", id: "../other", stamp: "1" }), false);
  assert.equal(valid({ op: "discardArchive", id: "../other" }), false);
  assert.equal(valid({ op: "forget", id: "x".repeat(201) }), false);
  assert.equal(valid({ op: "forget", id: "a\0" }), false);
  assert.equal(valid({ op: "draft", id: "draft-card-a", data: { value: 1 } }), true);
  assert.equal(valid({ op: "draft", id: "draft-card-a", data: null }), false);
  assert.equal(valid({ op: "draft", id: "card-a", data: {} }), false);
});

test("Sync needs an account and whole versions", () => {
  const valid = (request) => syncSchema.safeParse(request).success;
  assert.equal(valid({ account: "a", versions: { "card-a": 1 }, revision: 0 }), true);
  assert.equal(valid({ account: "a", versions: { "card-a": 1.5 }, revision: 0 }), false);
  assert.equal(valid({ account: "a", versions: { "a\0": 1 }, revision: 0 }), false);
  assert.equal(valid({ account: "a", versions: [], revision: 0 }), false);
  assert.equal(valid(null), false);
});
