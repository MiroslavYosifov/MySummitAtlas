import { ownsReferences } from "../workspace/ownership";
import { sql } from "drizzle-orm";
import { writeWorkspace, type Database, type Session } from "../db/transaction";
import { z } from "zod";
import { requestSchema } from "../workspace/validation";
import { schema } from "../plan/schema";
import { size, coverImage, MAX_COVER, MAX_SOURCE, MAX_TURNS, MAX_VERSIONS } from "@/shared/labs/types";
const integer = z.number().int().nonnegative().safe();
export const canvasSchema = z
  .object({
    card: z.string().regex(/^card-[a-z0-9-]{1,76}$/),
    canvas: z.string().uuid(),
    title: z.string().trim().min(1).max(64),
    currentVersion: integer.positive().optional(),
    nextVersion: integer.positive().optional(),
    cover: z
      .object({ image: z.string().max(MAX_COVER).regex(coverImage), picked: integer.optional() })
      .optional(),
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
export async function stamp(db: Session, owner: string) {
  const { rows: [row] } = await db.execute<{ v: string }>(sql`
    SELECT COALESCE((SELECT SUM(version) FROM summit.workspace_entries WHERE owner=${owner}),0)::text || ':' ||
      COALESCE((SELECT revision FROM summit.plans WHERE owner=${owner}),0)::text || ':' ||
      COALESCE((SELECT SUM(updated+revision) FROM summit.lab_canvases WHERE owner=${owner}),0)::text AS v
  `);
  return row.v;
}

export async function restore(
  db: Database,
  owner: string,
  input: unknown,
  expected: string,
  replace: boolean,
  existing: string[],
) {
  const result = archive.safeParse(input);
  if (!result.success) return "invalid";
  const { workspace, simPlan, canvases } = result.data;
  const entries = workspace.filter((entry) => replace || !existing.includes(entry.id));
  return writeWorkspace(db, owner, async (tx) => {
    const { rows: known } = await tx.execute<{ card: string; canvas: string }>(sql`
      SELECT card,canvas FROM summit.lab_canvases WHERE owner=${owner}
    `);
    const incoming = canvases.filter(
      (canvas) => replace || !known.some((saved) => saved.canvas === canvas.canvas && saved.card === canvas.card),
    );
    const all = [...known, ...incoming];
    if (incoming.some((canvas) => new Set(all.filter((item) => item.card === canvas.card).map((item) => item.canvas)).size > 12))
      return "capacity";
    if ((await stamp(tx, owner)) !== expected) return "conflict";

    const now = Date.now();
    const { rowCount: pending } = await tx.execute(sql`
      SELECT 1 FROM summit.lab_usage WHERE owner=${owner} AND state='pending' AND started>${now - 180000} LIMIT 1
    `);
    if (pending) return "conflict";

    if (!(await ownsReferences(tx,owner,entries,replace?simPlan:undefined))) return "invalid";
    if (entries.length) {
      const rows = entries.map((entry) => sql`(${owner},${entry.id},1,${JSON.stringify(entry)},${now})`);
      await tx.execute(sql`
        INSERT INTO summit.workspace_entries AS current (owner,entry_key,version,data,updated) VALUES ${sql.join(rows, sql`, `)}
        ON CONFLICT (owner,entry_key) DO UPDATE SET version=current.version+1,data=excluded.data,updated=excluded.updated
      `);
    }
    if (simPlan && replace) {
      await tx.execute(sql`
        INSERT INTO summit.plans AS current (owner,revision,data,updated) VALUES (${owner},1,${JSON.stringify(simPlan)},${now})
        ON CONFLICT (owner) DO UPDATE SET revision=current.revision+1,data=excluded.data,updated=excluded.updated
      `);
    }
    if (incoming.length) {
      const rows = incoming.map(({ card, canvas, title, ...data }) =>
        sql`(${owner},${card},${canvas},${title},${JSON.stringify(data)},1,${now})`,
      );
      await tx.execute(sql`
        INSERT INTO summit.lab_canvases AS current (owner,card,canvas,title,data,revision,updated) VALUES ${sql.join(rows, sql`, `)}
        ON CONFLICT (owner,card,canvas) DO UPDATE SET revision=current.revision+1,title=excluded.title,data=excluded.data,updated=excluded.updated
      `);
    }
    return entries.length + incoming.length + (simPlan && replace ? 1 : 0);
  });
}
