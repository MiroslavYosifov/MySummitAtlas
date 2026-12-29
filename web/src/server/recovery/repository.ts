import { sql } from "drizzle-orm";
import type { Session } from "../db/transaction";

export type RecoveryKind = "trash" | "version" | "task" | "canvas";
type Memory = { kind: RecoveryKind; ref: string; title: string; data: unknown };

export async function rememberAll(tx: Session, owner: string, now: number, memories: Memory[]) {
  if (!memories.length) return;
  const rows = memories.map(
    ({ kind, ref, title, data }) =>
      sql`(${owner},${crypto.randomUUID()},${kind},${ref},${title},${JSON.stringify(data)},${now})`,
  );
  await tx.execute(sql`
    INSERT INTO summit.workspace_recovery (owner,id,kind,ref,title,data,created) VALUES ${sql.join(rows, sql`, `)}
  `);
}

export function remember(
  tx: Session,
  owner: string,
  kind: RecoveryKind,
  ref: string,
  title: string,
  data: unknown,
) {
  return rememberAll(tx, owner, Date.now(), [{ kind, ref, title, data }]);
}

/** Keep the most recent earlier versions of one record. */
export async function trimVersions(tx: Session, owner: string, ref: string, keep: number) {
  await tx.execute(sql`
    DELETE FROM summit.workspace_recovery WHERE owner=${owner} AND ref=${ref} AND kind='version' AND id NOT IN (
      SELECT id FROM summit.workspace_recovery WHERE owner=${owner} AND ref=${ref} AND kind='version'
      ORDER BY created DESC, id LIMIT ${keep}
    )
  `);
}

/** Earlier versions of one record, or everything in the trash. */
export async function listMemories(db: Session, owner: string, versionsOf: string | null) {
  const kind = versionsOf ? sql`kind='version' AND ref=${versionsOf}` : sql`kind IN ('task','canvas','trash')`;
  const { rows } = await db.execute(sql`
    SELECT id,kind,ref,title,created::double precision AS created FROM summit.workspace_recovery
    WHERE owner=${owner} AND ${kind} ORDER BY created DESC, id LIMIT 500
  `);
  return rows;
}

export async function findMemory(db: Session, owner: string, id: string): Promise<unknown> {
  const { rows } = await db.execute<{ data: string }>(sql`
    SELECT data FROM summit.workspace_recovery WHERE owner=${owner} AND id=${id}
  `);
  return rows[0] ? JSON.parse(rows[0].data) : null;
}

export async function forgetMemory(db: Session, owner: string, id: string) {
  await db.execute(sql`DELETE FROM summit.workspace_recovery WHERE owner=${owner} AND id=${id}`);
}

export async function putDraft(db: Session, owner: string, id: string, data: unknown) {
  await db.execute(sql`
    INSERT INTO summit.workspace_recovery (owner,id,ref,kind,title,data,created)
    VALUES (${owner},${id},'','draft','',${JSON.stringify(data)},${Date.now()})
    ON CONFLICT (owner,id) DO UPDATE SET data=excluded.data,created=excluded.created
  `);
}

/**
 * Changes whenever any saved record, plan or canvas changes.
 * It reads three tables in one statement so that they all come from the same moment.
 */
export async function stamp(db: Session, owner: string) {
  const { rows: [row] } = await db.execute<{ v: string }>(sql`
    SELECT COALESCE((SELECT SUM(version) FROM summit.workspace_entries WHERE owner=${owner}),0)::text || ':' ||
      COALESCE((SELECT revision FROM summit.plans WHERE owner=${owner}),0)::text || ':' ||
      COALESCE((SELECT SUM(updated+revision) FROM summit.lab_canvases WHERE owner=${owner}),0)::text AS v
  `);
  return row.v;
}
