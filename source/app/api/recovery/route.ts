import { env } from "cloudflare:workers";
import { identity } from "../../store";
import { readWorkspace } from "../../workspace/data";
import { restore, stamp } from "./archive";
import { size } from "../../workspace/studio/types";
export const dynamic = "force-dynamic";
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store, private" } });
export async function GET(req: Request) {
  const owner = await identity(),
    db = env.DB!;
  if (!owner) return reply({}, 401);
  const p = new URL(req.url).searchParams;
  if (p.has("backup")) {
    const version = await stamp(db, owner);
    const w = await readWorkspace(owner);
    const rows = (
      await db
        .prepare("SELECT card,canvas,title,data FROM lab_canvases WHERE owner=?")
        .bind(owner)
        .all<{ card: string; canvas: string; title: string; data: string }>()
    ).results;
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
    const r = await db
      .prepare("SELECT data FROM workspace_recovery WHERE owner=? AND id=?")
      .bind(owner, p.get("id"))
      .first<{ data: string }>();
    return reply(r ? JSON.parse(r.data) : null);
  }
  const ref = p.get("versions");
  const q =
    "SELECT id,kind,ref,title,created FROM workspace_recovery WHERE owner=? AND " +
    (ref ? "kind='version' AND ref=?" : "kind IN ('task','canvas','trash')") +
    " ORDER BY created DESC LIMIT 500";
  return reply(
    (
      await db
        .prepare(q)
        .bind(owner, ...(ref ? [ref] : []))
        .all()
    ).results,
  );
}
export async function POST(req: Request) {
  const owner = await identity(),
    db = env.DB!;
  if (!owner) return reply({}, 401);
  if (
    req.headers.get("content-type") !== "application/json" ||
    (req.headers.has("origin") && req.headers.get("origin") !== new URL(req.url).origin) ||
    (req.headers.has("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin")
  )
    return reply({}, 403);
  const text = await req.text();
  if (size(text) > 32 * 1024 * 1024) return reply({}, 413);
  const a = await Promise.resolve()
    .then(() => JSON.parse(text))
    .catch(() => null);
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
  if (typeof a?.id !== "string" || a.id.length > 200) return reply({}, 400);
  if (a.op === "forget") {
    await db.prepare("DELETE FROM workspace_recovery WHERE owner=? AND id=?").bind(owner, a.id).run();
    return reply({});
  }
  if (a.op === "draft" && /^draft-[a-z0-9:-]+$/.test(a.id) && size(text) < 1450000 && a.data != null) {
    await db
      .prepare(
        "INSERT INTO workspace_recovery(owner,id,ref,kind,title,data,created) VALUES(?,?,'','draft','',?,?) ON CONFLICT(owner,id) DO UPDATE SET data=excluded.data,created=excluded.created",
      )
      .bind(owner, a.id, JSON.stringify(a.data), Date.now())
      .run();
    return reply({});
  }
  return reply({}, 400);
}
