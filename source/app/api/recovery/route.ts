import { requestOrigin } from "../../../server/request-origin";
import { sql } from "drizzle-orm";
import { getDb } from "../../../server/db";
import { identity } from "../../store";
import { readWorkspace } from "../../workspace/data";
import { restore, stamp } from "./archive";
import { size } from "../../workspace/studio/types";
export const dynamic = "force-dynamic";
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store, private" } });
export async function GET(req: Request) {
  const owner = await identity();
  if (!owner) return reply({}, 401);
  const db = getDb();
  const p = new URL(req.url).searchParams;
  if (p.has("backup")) {
    const version = await stamp(db, owner);
    const w = await readWorkspace(owner);
    const { rows } = await db.execute<{ card: string; canvas: string; title: string; data: string }>(sql`
      SELECT card,canvas,title,data FROM summit.lab_canvases WHERE owner=${owner}
    `);
    if (version !== (await stamp(db, owner))) return reply({}, 409);
    return reply({
      stamp: version,
      format: "Summit-2",
      workspace: w.library.items,
      simPlan: w.snapshot.plan,
      canvases: rows.map(({ data, ...c }) => ({ ...c, ...JSON.parse(data) })),
    });
  }
  if (p.has("id")) {
    const id = p.get("id")!;
    if (id.includes("\0")) return reply(null);
    const { rows: [r] } = await db.execute<{ data: string }>(sql`
      SELECT data FROM summit.workspace_recovery WHERE owner=${owner} AND id=${id}
    `);
    return reply(r ? JSON.parse(r.data) : null);
  }
  const ref = p.get("versions");
  if (ref?.includes("\0")) return reply([]);
  const kind = ref ? sql`kind='version' AND ref=${ref}` : sql`kind IN ('task','canvas','trash')`;
  const { rows } = await db.execute(sql`
    SELECT id,kind,ref,title,created::double precision AS created FROM summit.workspace_recovery
    WHERE owner=${owner} AND ${kind} ORDER BY created DESC, id LIMIT 500
  `);
  return reply(rows);
}
export async function POST(req: Request) {
  const owner = await identity();
  if (!owner) return reply({}, 401);
  if (
    req.headers.get("content-type") !== "application/json" ||
    (req.headers.has("origin") && req.headers.get("origin") !== requestOrigin(req)) ||
    (req.headers.has("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin")
  )
    return reply({}, 403);
  const text = await req.text();
  if (size(text) > 32 * 1024 * 1024) return reply({}, 413);
  const a = await Promise.resolve()
    .then(() => JSON.parse(text))
    .catch(() => null);
  const db = getDb();
  if (a?.op === "restore" && typeof a.stamp === "string") {
    const w = await readWorkspace(owner);
    const n = await restore(
      db,
      owner,
      a.archive,
      a.stamp,
      a.replace === true,
      w.library.items.map((e) => e.id),
    );
    return typeof n === "number"
      ? reply({ count: n })
      : reply({ error: n }, n === "invalid" ? 400 : 409);
  }
  if (typeof a?.id !== "string" || a.id.length > 200 || a.id.includes("\0")) return reply({}, 400);
  if (a.op === "forget") {
    await db.execute(sql`DELETE FROM summit.workspace_recovery WHERE owner=${owner} AND id=${a.id}`);
    return reply({});
  }
  if (a.op === "draft" && /^draft-[a-z0-9:-]+$/.test(a.id) && size(text) < 1450000 && a.data != null) {
    await db.execute(sql`
      INSERT INTO summit.workspace_recovery (owner,id,ref,kind,title,data,created)
      VALUES (${owner},${a.id},'','draft','',${JSON.stringify(a.data)},${Date.now()})
      ON CONFLICT (owner,id) DO UPDATE SET data=excluded.data,created=excluded.created
    `);
    return reply({});
  }
  return reply({}, 400);
}
