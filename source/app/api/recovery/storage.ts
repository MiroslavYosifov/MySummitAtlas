import { buildLabs, labRemoval, looseLab, looseTopic } from "../../workspace/labTree";
import { defaults, materialize, type Entry } from "../../workspace/model";
import type { Plan } from "../../model";
import { seed } from "../../seed";
type Guard = [string, ...(string | number)[]];
export function remember(
  db: D1Database,
  owner: string,
  kind: string,
  ref: string,
  title: string,
  data: unknown,
  [guard, ...args]: Guard,
) {
  return db
    .prepare(
      `INSERT INTO workspace_recovery (owner,id,kind,ref,title,data,created) SELECT ?,?,?,?,?,?,? WHERE ${guard}`,
    )
    .bind(owner, crypto.randomUUID(), kind, ref, title, JSON.stringify(data), Date.now(), ...args);
}
export async function saveEntry(
  db: D1Database,
  owner: string,
  key: string,
  version: number,
  entry: Entry | null,
) {
  const guard: Guard = version
    ? [
        "EXISTS (SELECT 1 FROM workspace_entries WHERE owner=? AND entry_key=? AND version=?)",
        owner,
        key,
        version,
      ]
    : ["NOT EXISTS (SELECT 1 FROM workspace_entries WHERE owner=? AND entry_key=?)", owner, key];
  // Use the same parent/child constraint on both the write and the trash copy.
  // Concurrent tabs cannot delete a container just as an activity is added to it.
  const link =
    entry?.kind === "topic" ? entry.labId : entry?.kind === "card" ? entry.topicId : undefined;
  if (link && link !== looseLab && link !== looseTopic) {
    guard[0] +=
      " AND EXISTS (SELECT 1 FROM workspace_entries WHERE owner=? AND entry_key=? AND data IS NOT NULL)";
    guard.push(owner, link);
  }
  if (!entry && (key.startsWith("lab-") || key.startsWith("topic-"))) {
    const path = key.startsWith("lab-") ? "$.labId" : "$.topicId";
    guard[0] +=
      " AND NOT EXISTS (SELECT 1 FROM workspace_entries WHERE owner=? AND json_extract(data,?)=?)";
    guard.push(owner, path, key);
  }
  const q: D1PreparedStatement[] = [];
  if (!entry || entry.kind === "project" || entry.kind === "card") {
    const row = version
      ? await db
          .prepare("SELECT data FROM workspace_entries WHERE owner=? AND entry_key=? AND version=?")
          .bind(owner, key, version)
          .first<{ data: string | null }>()
      : null;
    const prev: Entry | undefined = version
      ? row?.data
        ? JSON.parse(row.data)
        : undefined
      : defaults("").find((x) => x.id === key);
    if (prev && prev.kind !== "graph") {
      if (!entry) q.push(remember(db, owner, "trash", key, prev.name, prev, guard));
      else if (
        prev.kind === "card" &&
        entry.kind === "card" &&
        (prev.name !== entry.name ||
          prev.details !== entry.details ||
          prev.extra !== entry.extra ||
          JSON.stringify(prev.moreQuestions || []) !== JSON.stringify(entry.moreQuestions || []) ||
          prev.url !== entry.url)
      ) {
        q.push(remember(db, owner, "version", key, prev.name, prev, guard));
        q.push(
          db
            .prepare(
              "DELETE FROM workspace_recovery WHERE owner=? AND ref=? AND kind='version' AND id NOT IN (SELECT id FROM workspace_recovery WHERE owner=? AND ref=? AND kind='version' ORDER BY created DESC LIMIT 20)",
            )
            .bind(owner, key, owner, key),
        );
      } else if (prev.kind === "project" && entry.kind === "project") {
        const removed = prev.todos.filter((t) => !entry.todos.some((n) => t.id === n.id));
        if (removed.length)
          q.push(remember(db, owner, "task", key, removed[0].title, removed, guard));
      }
    }
  }
  const str = entry ? JSON.stringify(entry) : null;
  const [condition, ...bindings] = guard;
  q.push(
    version
      ? db
          .prepare(
            "UPDATE workspace_entries SET version=version+1,updated=?,data=? WHERE owner=? AND entry_key=? AND " +
              condition,
          )
          .bind(Date.now(), str, owner, key, ...bindings)
      : db
          .prepare(
            "INSERT OR IGNORE INTO workspace_entries (owner,entry_key,version,updated,data) SELECT ?,?,1,?,? WHERE " +
              condition,
          )
          .bind(owner, key, Date.now(), str, ...bindings),
  );
  const out = await db.batch(q);
  return out.at(-1)?.meta.changes ? { version: version + 1 } : null;
}
// Move the entire confirmed subtree to trash as a single transaction. Canvas
// documents remain attached to their activity IDs so recovery also restores them.
export async function removeLabTree(
  db: D1Database,
  owner: string,
  key: string,
  expected: Record<string, number>,
) {
  const rows = (
    await db
      .prepare("SELECT entry_key AS key,version,data FROM workspace_entries WHERE owner=?")
      .bind(owner)
      .all<{ key: string; version: number; data: string | null }>()
  ).results;
  const { items, versions } = materialize("", rows);
  const labs = buildLabs(
    items,
    items.filter((e) => e.kind === "card"),
  );
  const targets = labRemoval(labs, key, items);
  if (
    !targets.length ||
    targets.length !== Object.keys(expected).length ||
    targets.some((e) => !Object.hasOwn(expected, e.id) || expected[e.id] !== (versions[e.id] || 0))
  )
    return null;

  // D1 batch is atomic. Abort before any write if a record changed or a child
  // appeared since the read, including a change from a different browser tab.
  const snapshot = JSON.stringify(versions);
  const keys = JSON.stringify(targets.map((e) => e.id));
  const now = Date.now();
  const ops = [
    db
      .prepare(
        `SELECT CASE WHEN
      (SELECT COUNT(*) FROM workspace_entries WHERE owner=?)=(SELECT COUNT(*) FROM json_each(?))
      AND NOT EXISTS (SELECT 1 FROM workspace_entries w WHERE w.owner=? AND NOT EXISTS
        (SELECT 1 FROM json_each(?) j WHERE j.key=w.entry_key AND j.value=w.version))
      THEN 1 ELSE json('stale') END`,
      )
      .bind(owner, snapshot, owner, snapshot),
    db
      .prepare(
        `INSERT INTO workspace_recovery(owner,id,kind,ref,title,data,created)
      SELECT owner,lower(hex(randomblob(16))),'trash',entry_key,json_extract(data,'$.name'),data,?
      FROM workspace_entries WHERE owner=? AND data IS NOT NULL AND entry_key IN (SELECT value FROM json_each(?))`,
      )
      .bind(now, owner, keys),
    ...targets
      .filter((e) => !versions[e.id])
      .map((e) => remember(db, owner, "trash", e.id, e.name, e, ["1"])),
    db
      .prepare(
        `INSERT INTO workspace_entries(owner,entry_key,version,data,updated)
      SELECT ?, value, 1, NULL, ? FROM json_each(?) WHERE 1
      ON CONFLICT(owner,entry_key) DO UPDATE SET version=version+1,data=NULL,updated=excluded.updated`,
      )
      .bind(owner, now, keys),
  ];
  try {
    await db.batch(ops);
    return Object.fromEntries(targets.map((e) => [e.id, (versions[e.id] || 0) + 1]));
  } catch {
    return null;
  }
}
export async function savePlan(db: D1Database, owner: string, revision: number, plan: Plan) {
  const row = revision
    ? await db
        .prepare("SELECT data FROM plans WHERE owner=? AND revision=?")
        .bind(owner, revision)
        .first<{ data: string }>()
    : null;
  const prev: Plan = revision ? (row ? JSON.parse(row.data) : plan) : seed;
  const removed = prev.tasks.filter((t) => !plan.tasks.some((n) => n.id === t.id));
  const q: D1PreparedStatement[] = [];
  if (removed.length)
    q.push(
      remember(
        db,
        owner,
        "task",
        "project-sim",
        removed[0].title,
        removed,
        revision
          ? ["EXISTS (SELECT 1 FROM plans WHERE owner=? AND revision=?)", owner, revision]
          : ["NOT EXISTS (SELECT 1 FROM plans WHERE owner=?)", owner],
      ),
    );
  q.push(
    revision
      ? db
          .prepare(
            "UPDATE plans SET revision=revision+1,updated=?,data=? WHERE owner=? AND revision=?",
          )
          .bind(Date.now(), JSON.stringify(plan), owner, revision)
      : db
          .prepare("INSERT OR IGNORE INTO plans (owner,revision,updated,data) VALUES(?,1,?,?)")
          .bind(owner, Date.now(), JSON.stringify(plan)),
  );
  const out = await db.batch(q);
  return out.at(-1)?.meta.changes ? { revision: revision + 1 } : null;
}
