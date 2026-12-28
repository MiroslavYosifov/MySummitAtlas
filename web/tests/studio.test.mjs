import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "../tests/postgres.mjs";
const { handleLab } = await import("../src/server/labs/handler.ts");
const { MAX_VERSIONS, LIMIT, preview, activeVersion } = await import("../src/shared/labs/types.ts");
const { readReply, prepare } = await import("../src/server/ai/openai.ts");
const { applyReply, tutorPrompt } = await import("../src/server/labs/chat.ts");
const { standard } = await import("../src/shared/labs/models.ts");
const makePayload = (...args) => prepare(tutorPrompt(...args));
const parseGeneration = (raw, history, prompt, mode, options = standard) =>
  applyReply(readReply(raw, options.model), history, prompt, mode, options);
const { append } = await import("../src/server/labs/history.ts");
const { accessFor } = await import("../src/server/ai/budget.ts");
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
async function setup(t) {
  const DB = await testDatabase(t);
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
    conn: DB.conn,
    simulate: (fn) => {
      mock = fn;
    },
    count: () => count,
  };
}

test("paid requests require a configured account and an owned canvas", async (t) => {
  const { call, settings, count } = await setup(t);
  assert.equal((await call(create, null)).status, 401);
  assert.equal((await call(create, owner, "https://other.invalid")).status, 403);
  assert.equal((await call({ ...create, card: "card-masters" })).status, 404);
  assert.equal((await call({ ...create, card: "card-does-not-exist" })).status, 404);
  assert.equal((await call(create)).status, 200);
  assert.equal((await call(create.card, visitor)).items.length, 0);
  assert.equal((await call(ask, visitor)).status, 409);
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
test("the model check requires same-origin signed-in access, sends no content and never generates", async (t) => {
  const { call, settings, simulate, count, conn } = await setup(t);
  const check = { op: "check" };
  assert.equal((await call(check, null)).status, 401);
  assert.equal((await call(check, visitor, "https://other.invalid")).status, 403);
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
  assert.equal((await conn.query("SELECT COUNT(*)::integer AS n FROM lab_usage")).rows[0].n, 0);
});
test("a link to a specific canvas cannot silently target another canvas", async (t) => {
  const { call, count } = await setup(t);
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
test("manual saves, conflict, selection, rename and deletion are scoped to one owner and canvas", async (t) => {
  const { call, count } = await setup(t);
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
  assert.equal(restored.items.find((x) => x.canvas === two.active.canvas).current, 1);
  const rename = await call({ ...create, op: "rename", title: "New title", revision: 4 });
  assert.equal(rename.active.title, "New title");
  assert.equal(
    (await call({ card: create.card, canvas: id, op: "remove", revision: 5 })).items.length,
    1,
  );
  assert.equal((await call("card-bits")).items.length, 0);
  assert.equal(count(), 0);
});
test("a paid turn sends only its own task, prompt and current code, and does not expose secrets", async (t) => {
  const { call, simulate, count, settings } = await setup(t);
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
test("a reservation blocks concurrent calls, stale writes and requests above the monthly limit", async (t) => {
  const { call, simulate, count, conn } = await setup(t);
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
  await conn.query("UPDATE lab_usage SET cost=$1", [LIMIT - 1]);
  assert.equal((await call({ ...ask, revision: 2, request: crypto.randomUUID() })).status, 429);
  assert.equal(count(), 1);
});
test("refusals, incomplete generations, errors and timeouts preserve the canvas and account for usage", async (t) => {
  const { call, simulate, count } = await setup(t);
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


test("switch and delete canvas versions without creating copies or reusing version numbers", async (t) => {
  const { call, count, simulate } = await setup(t);
  await call(create);
  await call(save);
  await call({ ...save, revision: 2, source: simulation });
  const action = { card: create.card, canvas: id };
  const selected = await call({ ...action, op: "selectVersion", revision: 3, n: 1 });
  assert.equal(selected.active.currentVersion, 1);
  assert.deepEqual([selected.items[0].count, selected.items[0].current], [2, 1]);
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
  const { canvasSchema } = await import("../src/server/recovery/archive.ts");
  const { revision, ...data } = generated.active;
  const parsed = canvasSchema.parse({ ...data, card: create.card });
  assert.equal(parsed.currentVersion, 3);
  assert.equal(parsed.nextVersion, 4);
  assert.equal(canvasSchema.safeParse({ ...parsed, currentVersion: 2 }).success, false);
});

function lesson(input) {
  return { op: "lesson", request: crypto.randomUUID(), language: "bg", input };
}
function lessonResponse(value) {
  const data = completion();
  data.output[1].content[0].text = JSON.stringify(value);
  return Response.json(data);
}
const quizInput = {
  task: "questions",
  source: "HTTP 404 means Not Found.",
  formats: ["single"],
  focus: "",
  goal: "mixed",
};
const quizRow = {
  format: "single",
  question: "Missing page?",
  answer: "404",
  options: ["404", "401", "500"],
  hint: "Client error",
  explanation: "HTTP 404 Not Found",
};
test("lesson actions require sign-in and share each account's canvas budget", async (t) => {
  const { call, settings, simulate, count, conn } = await setup(t);
  const request = lesson(quizInput);
  const access = async (user) => {
    const res = await handleLab(new Request(endpoint + "?lesson=access"), user, settings);
    return res.json();
  };
  assert.equal((await access(owner)).access, "ready");
  assert.equal((await access(visitor)).access, "ready");
  assert.equal((await access(visitor)).usage.limit, 1_000_000);
  assert.equal((await call(request, null)).status, 401);
  assert.equal((await call(request, visitor, "https://other.invalid")).status, 403);
  assert.equal((await call(request, owner, "https://other.invalid")).status, 403);
  settings.OPENAI_API_KEY = "";
  assert.equal((await access(owner)).access, "no-key");
  assert.equal((await call(request)).status, 403);
  settings.OPENAI_API_KEY = "testing-only";
  assert.equal((await call(lesson({ ...quizInput, formats: Array(11).fill("code") }))).status, 400);
  assert.equal((await call(lesson({ ...quizInput, source: "" }))).status, 400);
  assert.equal(count(), 0);
  let payload;
  simulate(async (_url, init) => {
    payload = JSON.parse(init.body);
    return lessonResponse({ questions: [quizRow] });
  });
  const result = await call(request);
  assert.equal(result.status, 200);
  assert.deepEqual(result.questions, [quizRow]);
  assert.equal(payload.store, false);
  assert.equal(payload.text.format.strict, true);
  assert.deepEqual(JSON.parse(payload.input), quizInput);
  assert.equal((await call(request)).status, 409);
  assert.equal((await access(owner)).usage.spent > 0, true);
  assert.equal((await conn.query("SELECT COUNT(*)::integer AS n FROM lab_canvases")).rows[0].n, 0);
  await conn.query("UPDATE lab_usage SET cost=$1", [LIMIT]);
  assert.equal((await call(lesson(quizInput))).status, 429);
  assert.equal(count(), 1);
  assert.equal((await call(lesson(quizInput),visitor)).status,200);
  assert.equal(count(),2);
});
test("lesson reviews reject malformed, unsafe or incomplete suggestions and preserve the original source", async (t) => {
  const { call, simulate } = await setup(t);
  for (const questions of [
    [],
    [{ ...quizRow, answer: "403" }],
    [{ ...quizRow, format: "open" }],
    [quizRow, quizRow],
  ]) {
    simulate(async () => lessonResponse({ questions }));
    assert.equal((await call(lesson(quizInput))).status, 502);
  }
  for (const markdown of ["", "![remote](https://example.com/image)", "<script>alert(1)</script>"]) {
    simulate(async () => lessonResponse({ markdown }));
    assert.equal((await call(lesson({ task: "example", source: "HTTP" }))).status, 502);
  }
  simulate(async () => Response.json(completion("incomplete")));
  assert.equal((await call(lesson(quizInput))).status, 502);
  for (const [task, markdown] of [
    ["simplify", "HTTP"],
    ["quiz", "?? Port?\n443"],
    ["diagram", "```flow\nClient → Server\n```"],
    ["example", "An example"],
    ["page", "## HTTP\nA lesson"],
  ]) {
    simulate(async () => lessonResponse({ markdown }));
    const input = {
      task,
      source: "HTTP",
      ...(task === "page" ? { sections: ["HTTP"], length: "short", shape: "process", include: [] } : {}),
    };
    assert.deepEqual(await call(lesson(input)), { status: 200, markdown });
  }
});
