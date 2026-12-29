import { sql } from "drizzle-orm";
import { z } from "zod";
import type { SharedItem, PublicSimulation } from "@/shared/sharing";
import { size } from "@/shared/labs/types";
import { buildLabs, looseTopic } from "@/shared/labs/labTree";
import { materialize, simID, simProject, type Project } from "@/shared/workspace/model";
import { writeWorkspace, type Database, type Session } from "../db/transaction";
import { bodyLimits, parseJson, readBody, trustedJson } from "../http/guard";
import { json } from "../http/respond";

const target = z
  .string()
  .regex(/^(project|topic)-[a-z0-9-]+$/)
  .max(81);
const input = z.discriminatedUnion("op", [
  z.object({ op: z.literal("view"), token: z.string().uuid() }).strict(),
  z.object({ op: z.literal("status"), target }).strict(),
  z.object({ op: z.literal("publish"), target, previous: z.string().uuid().nullable() }).strict(),
  z.object({ op: z.literal("revoke"), target, token: z.string().uuid() }).strict(),
]);

// Always select public fields from the authenticated owner's saved records.
// Never publish a workspace graph, AI chat, prior code version or personal exercise result.
async function snapshot(tx: Session, owner: string, key: string): Promise<SharedItem | null> {
  if (key.startsWith("project-")) {
    let project: Project;
    if (key === simID) {
      const {
        rows: [row],
      } = await tx.execute<{ data: string; revision: number }>(
        sql`SELECT data,revision FROM summit.plans WHERE owner=${owner} AND revision>0`,
      );
      if (!row) return null;
      project = simProject({ plan: JSON.parse(row.data), revision: row.revision }, false);
    } else {
      const {
        rows: [row],
      } = await tx.execute<{ data: string }>(
        sql`SELECT data FROM summit.workspace_entries WHERE owner=${owner} AND entry_key=${key} AND data IS NOT NULL`,
      );
      if (!row) return null;
      project = JSON.parse(row.data);
      if (project.kind !== "project" || project.id !== key) return null;
    }
    const { name, details, date, todos, planning } = project;
    return {
      kind: "project",
      name,
      details,
      date,
      tasks: todos.map(({ title, summary, status, priority, date, steps }) => ({
        title,
        summary,
        status,
        priority,
        date,
        steps: steps?.map(({ text, done }) => ({ text, done })),
      })),
      milestones:
        planning?.milestones.map(({ id, title, summary, date }) => ({ id, title, summary, date })) ?? [],
    };
  }
  const scope =
    key === looseTopic
      ? sql`(entry_key LIKE 'topic-%' OR entry_key LIKE 'card-%')`
      : sql`(entry_key=${key} OR (entry_key LIKE 'card-%' AND data::jsonb->>'topicId'=${key}))`;
  const { rows } = await tx.execute<{ key: string; version: number; data: string | null }>(sql`
   SELECT entry_key AS key,version,data FROM summit.workspace_entries WHERE owner=${owner} AND ${scope} ORDER BY updated,entry_key`);
  const { items } = materialize("", rows);
  const labs = buildLabs(
    items,
    items.filter((e) => e.kind === "card"),
  );
  const topic = labs.byTopic.get(key);
  if (!topic) return null;
  const activities = labs.items(key);
  const ids = activities.map((c) => c.id);
  const { rows: canvases } = await tx.execute<{ card: string; title: string; source: string | null }>(sql`
 SELECT card,title,COALESCE(
   (SELECT v->>'source' FROM jsonb_array_elements(data::jsonb->'versions') v WHERE v->'n'=data::jsonb->'currentVersion' LIMIT 1),
   data::jsonb->'versions'->-1->>'source'
 ) AS source
 FROM summit.lab_canvases WHERE owner=${owner} AND card IN (SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb))
 ORDER BY updated DESC,canvas LIMIT 501`);
  if (canvases.length > 500) throw new RangeError();
  const simulations: PublicSimulation[] = [];
  for (const c of activities) {
    simulations.push({
      name: c.name,
      details: c.details,
      canvases: canvases.flatMap((row) =>
        row.card === c.id && row.source ? [{ title: row.title, source: row.source }] : [],
      ),
    });
  }
  return {
    kind: "lab",
    name: topic.name,
    details: topic.details,
    simulations,
  };
}

export async function sharedItem(db: Session, token: string): Promise<SharedItem | null> {
  const {
    rows: [row],
  } = await db.execute<{ snapshot: string }>(
    sql`SELECT snapshot FROM summit.public_shares WHERE token=${token}::uuid`,
  );
  return row ? JSON.parse(row.snapshot) : null;
}

export async function handleShare(req: Request, db: Database, identity: () => Promise<string | null>) {
  if (req.method !== "POST" || !trustedJson(req, { requireOrigin: true })) return json({}, 403);
  const body = await readBody(req, bodyLimits.share);
  if (body === null) return json({}, 413);
  const parsed = input.safeParse(parseJson(body));
  if (!parsed.success) return json({}, 400);
  const a = parsed.data;
  if (a.op === "view") {
    const item = await sharedItem(db, a.token);
    return item ? json(item) : json({}, 404);
  }
  const owner = await identity();
  if (!owner) return json({}, 401);
  const key = a.target;
  return writeWorkspace(db, owner, async (tx) => {
    const {
      rows: [row],
    } = await tx.execute<{ token: string }>(
      sql`SELECT token FROM summit.public_shares WHERE owner=${owner} AND target=${key}`,
    );
    const token = row?.token ?? null;
    if (a.op === "status") return json({ token });
    if (a.op === "revoke") {
      if (token !== a.token) return json({}, 409);
      await tx.execute(sql`DELETE FROM summit.public_shares WHERE owner=${owner} AND target=${key}`);
      return json({ token: null });
    }
    if (a.previous !== token) return json({}, 409);
    const item = await snapshot(tx, owner, key);
    if (!item) return json({}, 404);
    const data = JSON.stringify(item);
    if (size(data) > 3000000) return json({}, 413);
    const next = token ?? crypto.randomUUID();
    await tx.execute(sql`INSERT INTO summit.public_shares (owner,target,token,snapshot) VALUES (${owner},${key},${next},${data})
     ON CONFLICT (owner,target) DO UPDATE SET snapshot=excluded.snapshot`);
    return json({ token: next });
  });
}
