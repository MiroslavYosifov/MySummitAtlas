import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./postgres.mjs";
const { handleLab } = await import("../src/server/labs/handler.ts");
const { canvasSchema } = await import("../src/server/recovery/archive.ts");
const { MAX_COVER } = await import("../src/shared/labs/types.ts");
const endpoint = "https://lab.invalid/api/labs";
const card = "card-gates";
const picture = (text) => "data:image/webp;base64," + Buffer.from(text).toString("base64");

async function setup(t) {
  const DB = await testDatabase(t);
  const call = async (body, userId = "one") => {
    const req =
      typeof body === "string"
        ? new Request(endpoint + body)
        : new Request(endpoint, {
            method: "POST",
            headers: { "content-type": "application/json", origin: "https://lab.invalid" },
            body: JSON.stringify(body),
          });
    const res = await handleLab(req, { userId, email: userId + "@example.invalid" }, { DB });
    return { status: res.status, ...(await res.json()) };
  };
  const canvas = async (title, time) => {
    const id = crypto.randomUUID();
    await call({ op: "create", revision: 0, card, canvas: id, title });
    await call({ op: "save", revision: 1, card, canvas: id, source: `<p>${title}</p>` });
    await DB.conn.query(
      "UPDATE summit.lab_canvases SET data=jsonb_set(data::jsonb,'{versions,0,time}',to_jsonb($1::bigint))::text WHERE canvas=$2",
      [time, id],
    );
    return id;
  };
  const cover = (id, text, fields) =>
    call({ op: "cover", card, canvas: id, revision: 2, image: picture(text), ...fields });
  return { DB, call, canvas, cover };
}

test("A lab is pictured from its first visualization until the user picks another", async (t) => {
  const { call, canvas, cover } = await setup(t);
  const get = () => call("?cover=" + card);
  assert.deepEqual(await get(), { status: 200 });
  const later = await canvas("Later", 200);
  const first = await canvas("First", 100);
  assert.deepEqual((await get()).canvas, { card, canvas: first, revision: 2, source: "<p>First</p>" });

  const saved = await cover(first, "auto", { auto: true });
  assert.equal(saved.active.revision, 2);
  assert.equal("cover" in saved.active, false);
  assert.equal((await get()).image, picture("auto"));

  await cover(later, "picked");
  assert.equal((await get()).image, picture("picked"));
  await cover(later, "background", { auto: true });
  assert.equal((await get()).image, picture("picked"));

  // Editing keeps the picture and deleting the visualization returns to the first one.
  await call({ op: "save", revision: 2, card, canvas: later, source: "<p>Edited</p>" });
  assert.equal((await get()).image, picture("picked"));
  await call({ op: "remove", revision: 3, card, canvas: later });
  assert.equal((await get()).image, picture("auto"));
});

test("Pictures are private, validated and kept in archives", async (t) => {
  const { DB, call, canvas, cover } = await setup(t);
  const id = await canvas("Mine", 100);
  assert.equal((await cover(id, "", { image: "data:image/svg+xml;base64,AAAA" })).status, 400);
  assert.equal((await cover(id, "", { image: "https://example.invalid/a.webp" })).status, 400);
  assert.equal((await cover(id, "x".repeat(MAX_COVER))).status, 400);
  assert.equal((await cover(id, "old", { revision: 1 })).status, 409);
  await cover(id, "mine");
  assert.deepEqual(await call("?cover=" + card, "two"), { status: 200 });
  assert.equal(
    (await call({ op: "cover", card, canvas: id, revision: 2, image: picture("two") }, "two")).status,
    409,
  );
  const { rows } = await DB.conn.query("SELECT card,canvas,title,data FROM summit.lab_canvases");
  const { data, ...row } = rows[0];
  assert.equal(canvasSchema.parse({ ...row, ...JSON.parse(data) }).cover.image, picture("mine"));
});
