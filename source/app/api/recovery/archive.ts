import { z } from "zod";
import { requestSchema } from "../../workspace/validation";
import { schema } from "../../planSchema";
import { size, MAX_SOURCE, MAX_TURNS, MAX_VERSIONS } from "../../workspace/studio/types";
const integer = z.number().int().nonnegative().safe();
export const canvasSchema = z
  .object({
    card: z.string().regex(/^card-[a-z0-9-]{1,76}$/),
    canvas: z.string().uuid(),
    title: z.string().trim().min(1).max(64),
    currentVersion: integer.positive().optional(),
    nextVersion: integer.positive().optional(),
    turns: z
      .array(
        z.object({
          prompt: z.string().max(3000),
          reply: z.string().max(5000),
          time: integer,
          cost: z.number().int().min(-1),
          version: integer.optional(),
          model: z.string().max(40).optional(),
        }),
      )
      .max(MAX_TURNS),
    versions: z
      .array(
        z.object({
          n: integer.positive(),
          label: z.string().max(100),
          time: integer,
          source: z
            .string()
            .min(1)
            .max(MAX_SOURCE)
            .refine((t) => size(t) <= MAX_SOURCE),
        }),
      )
      .max(MAX_VERSIONS),
  })
  .refine(
    (c) =>
      c.versions.every((v, i) => !i || c.versions[i - 1].n < v.n) &&
      (c.currentVersion === undefined || c.versions.some((v) => v.n === c.currentVersion)) &&
      (c.nextVersion === undefined || c.nextVersion > Math.max(c.versions.at(-1)?.n || 0, ...c.turns.map((t) => t.version || 0))) &&
      size(JSON.stringify(c)) < 1850000,
  );
export const archive = z
  .object({
    workspace: z
      .array(
        z
          .object({ id: z.string() })
          .passthrough()
          .transform((e, ctx) => {
            const r = requestSchema.safeParse({ entry: e, version: 0, key: e.id });
            if (!r.success || !r.data.entry || size(JSON.stringify(e)) > 1449000) {
              ctx.addIssue({ code: "custom", message: "record" });
              return z.NEVER;
            }
            return r.data.entry;
          }),
      )
      .max(5000),
    simPlan: schema.shape.plan.optional(),
    canvases: z.array(canvasSchema).max(500).default([]),
  })
  .refine((b) => {
    const p = b.simPlan;
    if (
      p &&
      (size(JSON.stringify(p)) > 1449000 ||
        new Set(p.tasks.map((t) => t.id)).size !== p.tasks.length ||
        p.tasks.some(
          (t) =>
            t.id >= p.nextTask ||
            (t.decision && !p.decisions.some((d) => d.id === t.decision)) ||
            (t.milestone && !p.milestones.some((d) => d.id === t.milestone)),
        ))
    )
      return false;
    return (
      new Set(b.workspace.map((e) => e.id)).size === b.workspace.length &&
      new Set(b.canvases.map((c) => c.card + c.canvas)).size === b.canvases.length
    );
  });
export async function stamp(db: D1Database, owner: string) {
  const sql =
    "SELECT COALESCE((SELECT SUM(version) FROM workspace_entries WHERE owner=?1),0)||':'||COALESCE((SELECT revision FROM plans WHERE owner=?1),0)||':'||COALESCE((SELECT SUM(updated+revision) FROM lab_canvases WHERE owner=?1),0) AS v";
  return (await db.prepare(sql).bind(owner).first<{ v: string }>())!.v;
}
export async function restore(
  db: D1Database,
  owner: string,
  input: unknown,
  expected: string,
  replace: boolean,
  existing: string[],
) {
  const result = archive.safeParse(input);
  if (!result.success) return "invalid";
  const { workspace, simPlan, canvases } = result.data;
  const entries = workspace.filter((x) => replace || !existing.includes(x.id));
  const known = (
    await db
      .prepare("SELECT card,canvas FROM lab_canvases WHERE owner=?")
      .bind(owner)
      .all<{ card: string; canvas: string }>()
  ).results;
  const incoming = canvases.filter(
    (c) => replace || !known.some((k) => k.canvas === c.canvas && k.card === c.card),
  );
  const all = [...known, ...incoming];
  if (
    incoming.some((c) => new Set(all.filter((t) => t.card === c.card).map((t) => t.canvas)).size > 12)
  )
    return "capacity";
  if ((await stamp(db, owner)) !== expected) return "conflict";
  const now = Date.now();
  // Force a rollback of the entire D1 batch if the preview became stale during validation.
  const ops = [
    db
      .prepare(
        `SELECT CASE WHEN (SELECT COALESCE((SELECT SUM(version) FROM workspace_entries WHERE owner=?1),0)||':'||COALESCE((SELECT revision FROM plans WHERE owner=?1),0)||':'||COALESCE((SELECT SUM(updated+revision) FROM lab_canvases WHERE owner=?1),0))=?2 AND NOT EXISTS (SELECT 1 FROM lab_usage WHERE owner=?1 AND state='pending' AND started>?3) THEN 1 ELSE json('stale') END`,
      )
      .bind(owner, expected, now - 180000),
  ];
  for (const e of entries)
    ops.push(
      db
        .prepare(
          "INSERT INTO workspace_entries (owner,entry_key,version,data,updated) VALUES(?,?,1,?,?) ON CONFLICT(owner,entry_key) DO UPDATE SET version=version+1,data=excluded.data,updated=excluded.updated",
        )
        .bind(owner, e.id, JSON.stringify(e), now),
    );
  if (simPlan && replace)
    ops.push(
      db
        .prepare(
          "INSERT INTO plans(owner,revision,data,updated) VALUES(?,1,?,?) ON CONFLICT(owner) DO UPDATE SET revision=revision+1,data=excluded.data,updated=excluded.updated",
        )
        .bind(owner, JSON.stringify(simPlan), now),
    );
  for (const { card, canvas, title, ...data } of incoming)
    ops.push(
      db
        .prepare(
          "INSERT INTO lab_canvases(owner,card,canvas,title,data,revision,updated) VALUES(?,?,?,?,?,1,?) ON CONFLICT(owner,card,canvas) DO UPDATE SET revision=revision+1,title=excluded.title,data=excluded.data,updated=excluded.updated",
        )
        .bind(owner, card, canvas, title, JSON.stringify(data), now),
    );
  try {
    await db.batch(ops);
    return ops.length - 1;
  } catch {
    return "conflict";
  }
}
