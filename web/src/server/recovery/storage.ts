import { sql } from "drizzle-orm";
import { buildLabs, labRemoval, looseLab, looseTopic } from "@/shared/labs/labTree";
import { defaults, materialize, type Entry } from "@/shared/workspace/model";
import type { Plan } from "@/shared/plan/model";
import { seed } from "../plan/seed";
import { writeWorkspace, type Database, type Session } from "../db/transaction";

export function remember(
  tx: Session,
  owner: string,
  kind: string,
  ref: string,
  title: string,
  data: unknown,
) {
  return tx.execute(sql`
    INSERT INTO summit.workspace_recovery (owner,id,kind,ref,title,data,created)
    VALUES (${owner},${crypto.randomUUID()},${kind},${ref},${title},${JSON.stringify(data)},${Date.now()})
  `);
}

export function saveEntry(db: Database, owner: string, key: string, version: number, entry: Entry | null) {
  return writeWorkspace(db, owner, async (tx) => {
    const { rows: [previous] } = await tx.execute<{ version: number; data: string | null }>(sql`
      SELECT version,data FROM summit.workspace_entries WHERE owner=${owner} AND entry_key=${key}
    `);
    if ((previous?.version ?? 0) !== version) return null;

    const link = entry?.kind === "topic" ? entry.labId : entry?.kind === "card" ? entry.topicId : undefined;
    if (link && link !== looseLab && link !== looseTopic) {
      const { rowCount } = await tx.execute(sql`
        SELECT 1 FROM summit.workspace_entries WHERE owner=${owner} AND entry_key=${link} AND data IS NOT NULL
      `);
      if (!rowCount) return null;
    }
    if (!entry && (key.startsWith("lab-") || key.startsWith("topic-"))) {
      const field = key.startsWith("lab-") ? "labId" : "topicId";
      const { rowCount } = await tx.execute(sql`
        SELECT 1 FROM summit.workspace_entries WHERE owner=${owner} AND data::jsonb ->> ${field}::text = ${key} LIMIT 1
      `);
      if (rowCount) return null;
    }

    if (!entry || entry.kind === "project" || entry.kind === "card") {
      const prev: Entry | undefined = previous
        ? previous.data ? JSON.parse(previous.data) : undefined
        : defaults("").find((record) => record.id === key);
      if (prev && prev.kind !== "graph") {
        if (!entry) await remember(tx, owner, "trash", key, prev.name, prev);
        else if (
          prev.kind === "card" && entry.kind === "card" &&
          (prev.name !== entry.name || prev.details !== entry.details || prev.extra !== entry.extra ||
            JSON.stringify(prev.firstQuestion) !== JSON.stringify(entry.firstQuestion) ||
            prev.exerciseMode !== entry.exerciseMode || prev.shuffle !== entry.shuffle ||
            JSON.stringify(prev.moreQuestions || []) !== JSON.stringify(entry.moreQuestions || []) ||
            prev.url !== entry.url)
        ) {
          await remember(tx, owner, "version", key, prev.name, prev);
          await tx.execute(sql`
            DELETE FROM summit.workspace_recovery WHERE owner=${owner} AND ref=${key} AND kind='version' AND id NOT IN (
              SELECT id FROM summit.workspace_recovery WHERE owner=${owner} AND ref=${key} AND kind='version'
              ORDER BY created DESC, id LIMIT 20
            )
          `);
        } else if (prev.kind === "project" && entry.kind === "project") {
          const removed = prev.todos.filter((task) => !entry.todos.some((next) => task.id === next.id));
          if (removed.length) await remember(tx, owner, "task", key, removed[0].title, removed);
        }
      }
    }

    const nextVersion = version + 1;
    const data = entry ? JSON.stringify(entry) : null;
    await tx.execute(sql`
      INSERT INTO summit.workspace_entries (owner,entry_key,version,updated,data)
      VALUES (${owner},${key},${nextVersion},${Date.now()},${data})
      ON CONFLICT (owner,entry_key) DO UPDATE SET version=excluded.version,updated=excluded.updated,data=excluded.data
    `);
    return { version: nextVersion };
  });
}

// Keep canvases attached to their activity IDs so recovery also restores them.
export function removeLabTree(db: Database, owner: string, key: string, expected: Record<string, number>) {
  return writeWorkspace(db, owner, async (tx) => {
    const { rows } = await tx.execute<{ key: string; version: number; data: string | null }>(sql`
      SELECT entry_key AS key,version,data FROM summit.workspace_entries WHERE owner=${owner}
    `);
    const { items, versions } = materialize("", rows);
    const labs = buildLabs(items, items.filter((entry) => entry.kind === "card"));
    const targets = labRemoval(labs, key, items);
    if (
      !targets.length || targets.length !== Object.keys(expected).length ||
      targets.some((entry) => !Object.hasOwn(expected, entry.id) || expected[entry.id] !== (versions[entry.id] || 0))
    ) return null;

    const now = Date.now();
    const versionsAfter = Object.fromEntries(targets.map((entry) => [entry.id, (versions[entry.id] || 0) + 1]));
    const tombstones = targets.map((entry) => sql`(${owner},${entry.id},${versionsAfter[entry.id]},NULL,${now})`);
    const trash = targets.map((entry) => sql`(${owner},${crypto.randomUUID()},'trash',${entry.id},${entry.name},${JSON.stringify(entry)},${now})`);
    await tx.execute(sql`
      INSERT INTO summit.workspace_recovery (owner,id,kind,ref,title,data,created) VALUES ${sql.join(trash, sql`, `)}
    `);
    await tx.execute(sql`
      INSERT INTO summit.workspace_entries (owner,entry_key,version,data,updated) VALUES ${sql.join(tombstones, sql`, `)}
      ON CONFLICT (owner,entry_key) DO UPDATE SET version=excluded.version,data=NULL,updated=excluded.updated
    `);
    return versionsAfter;
  });
}

export function savePlan(db: Database, owner: string, revision: number, plan: Plan) {
  return writeWorkspace(db, owner, async (tx) => {
    const { rows: [previous] } = await tx.execute<{ revision: number; data: string }>(sql`
      SELECT revision,data FROM summit.plans WHERE owner=${owner}
    `);
    if ((previous?.revision ?? 0) !== revision) return null;
    const previousPlan: Plan = previous ? JSON.parse(previous.data) : seed;
    const removed = previousPlan.tasks.filter((task) => !plan.tasks.some((next) => task.id === next.id));
    if (removed.length) await remember(tx, owner, "task", "project-sim", removed[0].title, removed);
    const nextRevision = revision + 1;
    await tx.execute(sql`
      INSERT INTO summit.plans (owner,revision,data,updated) VALUES (${owner},${nextRevision},${JSON.stringify(plan)},${Date.now()})
      ON CONFLICT (owner) DO UPDATE SET revision=excluded.revision,data=excluded.data,updated=excluded.updated
    `);
    return { revision: nextRevision };
  });
}
