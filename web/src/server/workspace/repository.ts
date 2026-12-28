import { sql } from "drizzle-orm";
import { looseTopic } from "@/shared/labs/labTree";
import type { Entry } from "@/shared/workspace/model";
import type { Session } from "../db/transaction";

/** Null data marks a deleted record. `updated` arrives as text because the column is a bigint. */
export type EntryRow = { key: string; version: number; updated: string; data: string | null };

const columns = sql`entry_key AS key,version,data,updated`;

export async function listEntries(db: Session, owner: string) {
  const { rows } = await db.execute<EntryRow>(sql`
    SELECT ${columns} FROM summit.workspace_entries WHERE owner=${owner} ORDER BY updated,entry_key
  `);
  return rows;
}

/** Records whose version differs from the one the browser already has. */
export async function listChangedEntries(db: Session, owner: string, versions: Record<string, number>) {
  const { rows } = await db.execute<EntryRow>(sql`
    SELECT ${columns} FROM summit.workspace_entries w WHERE owner=${owner}
      AND NOT EXISTS (SELECT 1 FROM jsonb_each(${JSON.stringify(versions)}::jsonb) j
        WHERE j.key=w.entry_key AND j.value=to_jsonb(w.version))
    ORDER BY updated,entry_key
  `);
  return rows;
}

export async function findEntries(db: Session, owner: string, keys: Iterable<string>) {
  const { rows } = await db.execute<EntryRow>(sql`
    SELECT ${columns} FROM summit.workspace_entries
    WHERE owner=${owner} AND entry_key IN (SELECT jsonb_array_elements_text(${JSON.stringify([...keys])}::jsonb))
  `);
  return rows;
}

export async function findEntry(db: Session, owner: string, key: string): Promise<EntryRow | undefined> {
  const { rows } = await db.execute<EntryRow>(sql`
    SELECT ${columns} FROM summit.workspace_entries WHERE owner=${owner} AND entry_key=${key}
  `);
  return rows[0];
}

export async function hasEntries(db: Session, owner: string) {
  const { rows } = await db.execute(sql`SELECT 1 FROM summit.workspace_entries WHERE owner=${owner} LIMIT 1`);
  return rows.length > 0;
}

/** Whether any record still points at this lab or topic. */
export async function hasChildren(db: Session, owner: string, field: "labId" | "topicId", key: string) {
  const { rows } = await db.execute(sql`
    SELECT 1 FROM summit.workspace_entries WHERE owner=${owner} AND data::jsonb ->> ${field}::text = ${key} LIMIT 1
  `);
  return rows.length > 0;
}

/** The records needed to list the activities of one topic. */
export async function listTopicEntries(db: Session, owner: string, topic: string) {
  const scope =
    topic === looseTopic
      ? sql`(entry_key LIKE 'topic-%' OR entry_key LIKE 'card-%')`
      : sql`(entry_key=${topic} OR (entry_key LIKE 'card-%' AND data::jsonb->>'topicId'=${topic}))`;
  const { rows } = await db.execute<EntryRow>(sql`
    SELECT ${columns} FROM summit.workspace_entries WHERE owner=${owner} AND ${scope} ORDER BY updated,entry_key
  `);
  return rows;
}

type Write = { key: string; version: number; entry: Entry | null };

const values = (owner: string, now: number, writes: Write[]) =>
  sql.join(
    writes.map(
      ({ key, version, entry }) =>
        sql`(${owner},${key},${version},${now},${entry ? JSON.stringify(entry) : null})`,
    ),
    sql`, `,
  );

/** Store records at the given versions. Check the current versions under the owner lock first. */
export async function putEntries(tx: Session, owner: string, now: number, writes: Write[]) {
  if (!writes.length) return;
  await tx.execute(sql`
    INSERT INTO summit.workspace_entries (owner,entry_key,version,updated,data) VALUES ${values(owner, now, writes)}
    ON CONFLICT (owner,entry_key) DO UPDATE SET version=excluded.version,updated=excluded.updated,data=excluded.data
  `);
}

/** Add records that have never been saved. Existing and deleted records stay as they are. */
export async function addMissingEntries(tx: Session, owner: string, now: number, entries: Map<string, Entry | null>) {
  if (!entries.size) return;
  const writes = Array.from(entries, ([key, entry]) => ({ key, version: 1, entry }));
  await tx.execute(sql`
    INSERT INTO summit.workspace_entries (owner,entry_key,version,updated,data) VALUES ${values(owner, now, writes)}
    ON CONFLICT (owner,entry_key) DO NOTHING
  `);
}

/** Overwrite records with a newer version each, whatever their current version is. */
export async function replaceEntries(tx: Session, owner: string, now: number, entries: Map<string, Entry | null>) {
  if (!entries.size) return;
  const writes = Array.from(entries, ([key, entry]) => ({ key, version: 1, entry }));
  await tx.execute(sql`
    INSERT INTO summit.workspace_entries AS current (owner,entry_key,version,updated,data) VALUES ${values(owner, now, writes)}
    ON CONFLICT (owner,entry_key) DO UPDATE
    SET version=current.version+1,updated=excluded.updated,data=excluded.data
  `);
}
