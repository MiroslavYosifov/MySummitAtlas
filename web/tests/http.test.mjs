import "tsx/esm";
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

// Outside Next.js there is no session, so every trusted request must stop at 401.
delete process.env.SUPABASE_URL;
delete process.env.DATABASE_URL;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    return next(specifier === "next/headers" ? "next/headers.js" : specifier, context);
  },
});
const { bodyLimits, parseJson, readBody, trustedForm, trustedJson } = await import("../src/server/http/guard.ts");
const workspace = await import("../src/server/workspace/api.ts");
const plan = await import("../src/server/plan/api.ts");
const recovery = await import("../src/server/recovery/api.ts");
const labs = await import("../src/server/labs/handler.ts");
const sharing = await import("../src/server/sharing/handler.ts");

const origin = "https://summit.example";
const request = (headers, body = "{}", method = "POST") =>
  new Request(origin + "/api/test", { method, headers: { "content-type": "application/json", ...headers }, body });

const allowed = [
  { origin, "sec-fetch-site": "same-origin" },
  { origin },
  { origin, "content-type": "application/json; charset=utf-8" },
];
const refused = [
  { origin: "https://other.invalid" },
  { origin: "null" },
  { origin, "sec-fetch-site": "cross-site" },
  { origin, "sec-fetch-site": "same-site" },
  { origin, "sec-fetch-site": "none" },
  { origin, "content-type": "text/plain" },
  { origin, "content-type": "application/x-www-form-urlencoded" },
];
const visitor = { userId: "visitor", email: "visitor@example.invalid" };
const never = () => assert.fail("A refused request reached the session or the database");
const db = { execute: never, transaction: never };

const writes = {
  "workspace sync": (headers) => workspace.POST(request(headers)),
  "workspace save": (headers) => workspace.PUT(request(headers, "{}", "PUT")),
  plan: (headers) => plan.PUT(request(headers, "{}", "PUT")),
  recovery: (headers) => recovery.POST(request(headers)),
  labs: (headers) => labs.handleLab(request(headers), visitor, { DB: db }),
  sharing: (headers) => sharing.handleShare(request(headers), db, never),
};
for (const [name, send] of Object.entries(writes)) {
  test(`${name} refuses writes from other sites and other content types`, async () => {
    for (const headers of refused) {
      const response = await send(headers);
      assert.equal(response.status, 403, JSON.stringify(headers));
      assert.match(response.headers.get("cache-control"), /no-store/);
    }
    for (const headers of allowed) assert.notEqual((await send(headers)).status, 403, JSON.stringify(headers));
  });
}

test("Requests without a session stop at 401", async () => {
  const headers = { origin };
  for (const name of ["workspace sync", "workspace save", "plan", "recovery"])
    assert.equal((await writes[name](headers)).status, 401, name);
  for (const get of [workspace.GET, plan.GET, recovery.GET])
    assert.equal((await get(new Request(origin + "/api/test"))).status, 401);
  assert.equal((await labs.handleLab(request(headers), null, {})).status, 401);
  const target = JSON.stringify({ op: "status", target: "project-a" });
  assert.equal((await sharing.handleShare(request(headers, target), db, async () => null)).status, 401);
});

test("Only the public share endpoint requires an Origin header", async () => {
  assert.equal(trustedJson(request({})), true);
  assert.equal(trustedJson(request({}), { requireOrigin: true }), false);
  assert.equal((await writes.sharing({})).status, 403);
});

test("Body limits count bytes, with or without a declared length", async () => {
  assert.equal(await readBody(request({}, "б".repeat(5)), 10), "б".repeat(5));
  assert.equal(await readBody(request({}, "б".repeat(6)), 10), null);
  assert.equal(await readBody(request({ "content-length": "11" }, "{}"), 10), null);
  const large = " ".repeat(bodyLimits.labs + 1);
  assert.equal((await labs.handleLab(request({ origin }, large), visitor, { DB: db })).status, 413);
  assert.equal((await sharing.handleShare(request({ origin }, " ".repeat(1025)), db, never)).status, 413);
});

test("Broken JSON is told apart from null", () => {
  assert.equal(parseJson("{"), undefined);
  assert.equal(parseJson("null"), null);
});

test("Forms must come from our own pages", () => {
  const form = "application/x-www-form-urlencoded";
  assert.equal(trustedForm(request({ origin, "content-type": form })), true);
  assert.equal(trustedForm(request({ "content-type": form })), false);
  assert.equal(trustedForm(request({ origin: "https://other.invalid", "content-type": form })), false);
  assert.equal(trustedForm(request({ origin })), false);
});
