import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
const { handleLab } = await import("../app/api/labs/handler.ts");
const { MAX_VERSIONS, LIMIT, preview, activeVersion } = await import("../app/workspace/studio/types.ts");
const { append, accessFor, makePayload, parseGeneration } = await import("../app/api/labs/ai.ts");
const owner = { userId: "one", email: "account@example.invalid" };
const visitor = { userId: "two", email: "visitor@example.invalid" };
const id = crypto.randomUUID();
const endpoint = "https://lab.invalid/api/labs";
const create = { op: "create", revision: 0, card: "card-gates", canvas: id, title: "Logic" };
const save = { op: "save", revision: 1, card: create.card, canvas: id, source: "<p>First</p>" };
const ask = {
  op: "send",
  prompt: "Build a circuit",
  mode: "edit",
  request: crypto.randomUUID(),
  card: create.card,
  canvas: id,
  revision: 1,
};
const simulation = "<p>Second</p><script>1+1</script>";
function completion(status = "completed", src = simulation) {
  return {
    status,
    usage: {
      input_tokens: 1000,
      output_tokens: 500,
      input_tokens_details: { cached_tokens: 100, cache_write_tokens: 100 },
    },
    output: [
      { type: "reasoning" },
      {
        type: "message",
        content: [{ type: "output_text", text: JSON.stringify({ reply: "Ready", source: src }) }],
      },
    ],
  };
}
function setup() {
  const sqlite = new DatabaseSync(":memory:");
  for (const file of readdirSync("drizzle")
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    sqlite.exec(readFileSync("drizzle/" + file, "utf8"));
  }
  const DB = {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      return {
        bind(...args) {
          return {
            first: () => stmt.get(...args) ?? null,
            all: () => ({ results: stmt.all(...args) }),
            run: () => ({ meta: stmt.run(...args) }),
          };
        },
      };
    },
    batch(items) {
      return items.map((s) => s.run());
    },
  };
  let count = 0;
  const settings = { DB, OPENAI_API_KEY: "testing-only", LABS_OWNER_EMAIL: owner.email };
  let mock = async () => Response.json(completion());
  async function call(body, user = owner, origin = "https://lab.invalid") {
    const req =
      typeof body === "string"
        ? new Request(endpoint + "?card=" + body)
        : new Request(endpoint, {
            method: "POST",
            headers: { "content-type": "application/json", origin },
            body: JSON.stringify(body),
          });
    const res = await handleLab(req, user, settings, async (...args) => {
      count++;
      return mock(...args);
    });
    return { status: res.status, ...(await res.json()) };
  }
  return {
    settings,
    call,
    sqlite,
    simulate: (fn) => {
      mock = fn;
    },
    count: () => count,
  };
}

test("only the designated signed-in account can call the paid provider", async () => {
  const { call, settings, count } = setup();
  assert.equal((await call(create, null)).status, 401);
  assert.equal((await call(create, owner, "https://other.invalid")).status, 403);
  assert.equal((await call({ ...create, card: "card-masters" })).status, 404);
  assert.equal((await call({ ...create, card: "card-does-not-exist" })).status, 404);
  assert.equal((await call(create)).status, 200);
  assert.equal((await call(create.card, visitor)).items.length, 0);
  assert.equal((await call(ask, visitor)).status, 403);
  assert.equal((await call(ask, owner, "null")).status, 403);
  assert.equal((await call({ ...ask, model: "other" })).status, 400);
  assert.equal((await call({ ...ask, prompt: " " })).status, 400);
  settings.LABS_OWNER_EMAIL = "";
  assert.equal((await call(ask)).status, 403);
  settings.LABS_OWNER_EMAIL = owner.email;
  settings.OPENAI_API_KEY = "";
  assert.equal((await call(ask)).status, 403);
  assert.equal((await call(create.card)).access, "no-key");
  assert.equal(count(), 0);
  assert.equal(accessFor("Account@EXAMPLE.invalid", owner.email, true), "ready");
});
test("the model check requires same-origin owner access, sends no content and never generates", async () => {
  const { call, settings, simulate, count, sqlite } = setup();
  const check = { op: "check" };
  assert.equal((await call(check, null)).status, 401);
  assert.equal((await call(check, visitor)).status, 403);
  assert.equal((await call(check, owner, "https://other.invalid")).status, 403);
  assert.equal((await call({ ...check, model: "other" })).status, 400);
  settings.OPENAI_API_KEY = "   ";
  assert.equal((await call(check)).status, 403);
  assert.equal(count(), 0);
  settings.OPENAI_API_KEY = " testing-only ";
  simulate(async (url, init) => {
    assert.equal(url, "https://api.openai.com/v1/models/gpt-6.2-sol");
    assert.equal(init.method, "GET");
    assert.equal(init.redirect, "error");
    assert.equal(init.body, undefined);
    assert.equal(init.headers.Authorization, "Bearer testing-only");
    return Response.json({ id: "gpt-6.2-sol", secret: "never-return" });
  });
  assert.deepEqual(await call(check), { status: "available" });
  for (const [status, kind] of [
    [401, "rejected"],
    [403, "denied"],
    [404, "missing"],
    [429, "limited"],
    [503, "unreachable"],
  ]) {
    simulate(async () => Response.json({ error: "do not expose" }, { status }));
    assert.deepEqual(await call(check), { status: kind });
  }
  simulate(async () => Response.json({ id: "other" }));
  assert.deepEqual(await call(check), { status: "unreachable" });
  simulate(async () => {
    throw Error("testing-only");
  });
  assert.deepEqual(await call(check), { status: "unreachable" });
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM lab_usage").get().n, 0);
});
test("a link to a specific canvas cannot silently target another canvas", async () => {
  const { call, count } = setup();
  await call(create);
  const second = crypto.randomUUID();
  await call({ ...create, canvas: second, title: "Demo", example: true });
  const link = create.card + "&canvas=" + id;
  assert.equal((await call(link)).active.canvas, id);
  assert.equal((await call(create.card + "&canvas=" + second)).active.title, "Demo");
  assert.equal((await call(link, visitor)).status, 404);
  assert.equal((await call("card-bits&canvas=" + second)).status, 404);
  await call({ op: "remove", revision: 1, card: create.card, canvas: id });
  assert.equal((await call(link)).status, 404);
  assert.equal((await call(create.card)).active.canvas, second);
  assert.equal(count(), 0);
});
test("manual saves, conflict, selection, rename and deletion are scoped to one owner and canvas", async () => {
  const { call, count } = setup();
  await call(create);
  const two = await call({ ...create, canvas: crypto.randomUUID(), example: true });
  assert.match(two.active.versions[0].source, /4-битов/);
  assert.equal(two.items.length, 2);
  assert.equal((await call(save, visitor)).status, 409);
  assert.equal((await call({ ...save, source: "б".repeat(37_000) })).status, 400);
  assert.equal((await call(save)).active.revision, 2);
  assert.equal((await call(save)).status, 409);
  await call({ ...save, revision: 2, source: simulation });
  const restored = await call({ op: "restore", revision: 3, card: create.card, canvas: id, n: 1 });
  assert.equal(activeVersion(restored.active).source, save.source);
  assert.equal(restored.active.versions.length, 2);
  const rename = await call({ ...create, op: "rename", title: "New title", revision: 4 });
  assert.equal(rename.active.title, "New title");
  assert.equal(
    (await call({ card: create.card, canvas: id, op: "remove", revision: 5 })).items.length,
    1,
  );
  assert.equal((await call("card-bits")).items.length, 0);
  assert.equal(count(), 0);
});
test("a paid turn sends only its own task, prompt and current code, and does not expose secrets", async () => {
  const { call, simulate, count, settings } = setup();
  await call(create);
  await call(save);
  simulate(async (url, init) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    assert.equal(init.headers.Authorization, "Bearer " + settings.OPENAI_API_KEY);
    const p = JSON.parse(init.body);
    assert.equal(p.model, "gpt-6.2-sol");
    assert.equal(p.store, false);
    assert.equal(JSON.parse(p.input).source, save.source);
    assert.doesNotMatch(init.body, /testing-only|account@example|card-masters/);
    return Response.json(completion());
  });
  const update = await call({ ...ask, revision: 2 });
  assert.equal(update.active.versions.at(-1).source, simulation);
  assert.equal(update.active.versions.at(-1).label, ask.prompt);
  assert.equal(update.active.turns[0].reply, "Ready");
  assert.equal(update.usage.spent, 6860);
  assert.equal(update.usage.held, 0);
  assert.doesNotMatch(JSON.stringify(update), /testing-only|account@example/);
  const retry = await call({ ...ask, revision: 3 });
  assert.equal(retry.status, 409);
  assert.equal(count(), 1);
  simulate(async () => Response.json(completion()));
  const chat = await call({ ...ask, mode: "ask", revision: 3, request: crypto.randomUUID() });
  assert.equal(chat.active.versions.length, 2);
  assert.equal(chat.active.turns.length, 2);
  assert.equal(chat.active.versions.at(-1).source, simulation);
  assert.equal(chat.usage.spent, 13720);
});
test("a reservation blocks concurrent calls, stale writes and requests above the monthly limit", async () => {
  const { call, simulate, count, sqlite } = setup();
  await call(create);
  let release, signal;
  const started = new Promise((resolve) => {
    signal = resolve;
  });
  simulate(
    () =>
      new Promise((resolve) => {
        release = resolve;
        signal();
      }),
  );
  const first = call(ask);
  await started;
  assert.equal((await call({ ...ask, request: crypto.randomUUID() })).status, 409);
  assert.equal((await call(save)).status, 409);
  release(Response.json(completion()));
  await first;
  sqlite.prepare("UPDATE lab_usage SET cost=?").run(LIMIT - 1);
  assert.equal((await call({ ...ask, revision: 2, request: crypto.randomUUID() })).status, 429);
  assert.equal(count(), 1);
});
test("refusals, incomplete generations, errors and timeouts preserve the canvas and account for usage", async () => {
  const { call, simulate, count } = setup();
  await call(create);
  await call(save);
  const send = () => call({ ...ask, revision: 2, request: crypto.randomUUID() });
  simulate(async () =>
    Response.json(
      { error: { code: "insufficient_quota", message: "do not expose this" } },
      { status: 429 },
    ),
  );
  const rejected = await send();
  assert.doesNotMatch(rejected.error, /do not expose/);
  assert.equal((await call(create.card)).usage.held, 0);
  simulate(async () => Response.json(completion("incomplete")));
  assert.equal((await send()).status, 502);
  simulate(async () => {
    throw Error("testing-only");
  });
  assert.equal((await send()).status, 504);
  const result = await call(create.card);
  assert.equal(result.usage.spent, 6860);
  assert.ok(result.usage.held > 0);
  assert.equal(result.active.versions[0].source, save.source);
  assert.equal(result.active.revision, 2);
  assert.equal(count(), 3);
  const h = { turns: [], versions: [] };
  parseGeneration(
    { ...completion(), output: [{ type: "message", content: [{ type: "refusal", refusal: "no" }] }] },
    h,
    "go",
    "edit",
  );
  assert.equal(h.turns[0].reply, "no");
  assert.equal(h.versions.length, 0);
});
test("version bounds, question mode and preview policy", () => {
  const h = { turns: [], versions: [] };
  for (let i = 0; i < 30; i++) append(h, String(i), "hand");
  assert.equal(h.versions.length, MAX_VERSIONS);
  assert.equal(h.versions[0].n, 21);
  const p = makePayload({ name: "topic", details: "sample" }, "a", h, "Explain", "ask");
  assert.deepEqual(JSON.parse(p.body).text.format.schema.required, ["reply"]);
  assert.ok(p.reserve < LIMIT);
  const html = preview("<script>1</script>");
  assert.ok(html.indexOf("Content-Security-Policy") < html.indexOf("<script>"));
  assert.ok(html.includes("connect-src 'none'") && html.includes("form-action 'none'"));
});


test("switch and delete canvas versions without creating copies or reusing version numbers", async () => {
  const { call, count, simulate } = setup();
  await call(create);
  await call(save);
  await call({ ...save, revision: 2, source: simulation });
  const action = { card: create.card, canvas: id };
  const selected = await call({ ...action, op: "selectVersion", revision: 3, n: 1 });
  assert.equal(selected.active.currentVersion, 1);
  assert.deepEqual(selected.active.versions.map(v => v.n), [1,2]);
  assert.equal(activeVersion((await call(create.card)).active).source, save.source);
  assert.equal((await call({ ...action, op: "deleteVersion", revision: 4, n: 1 })).status, 409);
  assert.equal((await call({ ...action, op: "deleteVersion", revision: 3, n: 2 })).status, 409);
  const deleted = await call({ ...action, op: "deleteVersion", revision: 4, n: 2 });
  assert.deepEqual(deleted.active.versions.map(v => v.n), [1]);
  assert.equal(deleted.active.currentVersion, 1);
  assert.equal(count(), 0);
  simulate(async (_url, init) => {
    assert.equal(JSON.parse(JSON.parse(init.body).input).source, save.source);
    return Response.json(completion());
  });
  const generated = await call({ ...ask, revision: 5, request: crypto.randomUUID() });
  assert.deepEqual(generated.active.versions.map(v => v.n), [1,3]);
  assert.equal(activeVersion(generated.active).n, 3);
  assert.equal(generated.active.nextVersion, 4);
  const { canvasSchema } = await import("../app/api/recovery/archive.ts");
  const { revision, ...data } = generated.active;
  const parsed = canvasSchema.parse({ ...data, card: create.card });
  assert.equal(parsed.currentVersion, 3);
  assert.equal(parsed.nextVersion, 4);
  assert.equal(canvasSchema.safeParse({ ...parsed, currentVersion: 2 }).success, false);
});
