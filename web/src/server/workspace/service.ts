import { buildLabs, labRemoval } from "@/shared/labs/labTree";
import type { Card } from "@/shared/workspace/catalog";
import { defaults, hasRecordTime, materialize, readEntry, type Entry } from "@/shared/workspace/model";
import { writeWorkspace, type Database, type Session } from "../db/transaction";
import { remember, rememberAll, trimVersions } from "../recovery/repository";
import { ownsReferences } from "./ownership";
import { findEntry, hasChildren, listEntries, putEntries, type EntryRow } from "./repository";

const keptVersions = 20;

/** Whether an edit replaced content that the user may want back. */
function contentChanged(prev: Card, next: Card) {
  return (
    prev.name !== next.name || prev.details !== next.details || prev.extra !== next.extra ||
    JSON.stringify(prev.firstQuestion) !== JSON.stringify(next.firstQuestion) ||
    prev.exerciseMode !== next.exerciseMode || prev.shuffle !== next.shuffle ||
    JSON.stringify(prev.moreQuestions || []) !== JSON.stringify(next.moreQuestions || []) ||
    prev.url !== next.url
  );
}

/** Keep what this write is about to delete or replace. */
async function keepPrevious(tx: Session, owner: string, key: string, prev: Entry, entry: Entry | null) {
  if (prev.kind === "graph") return;
  if (!entry) {
    await remember(tx, owner, "trash", key, prev.name, prev);
  } else if (prev.kind === "card" && entry.kind === "card" && contentChanged(prev, entry)) {
    await remember(tx, owner, "version", key, prev.name, prev);
    await trimVersions(tx, owner, key, keptVersions);
  } else if (prev.kind === "project" && entry.kind === "project") {
    const removed = prev.todos.filter((task) => !entry.todos.some((next) => task.id === next.id));
    if (removed.length) await remember(tx, owner, "task", key, removed[0].title, removed);
  }
}

// Preserve the server's first write across edits. A restored tombstone carries its original date.
function keepCreationDate(entry: Entry, prev: Entry | undefined, previous: EntryRow | undefined, now: number) {
  if (!hasRecordTime(entry)) return;
  delete entry.updatedAt;
  if (prev) entry.createdAt = hasRecordTime(prev) ? prev.createdAt : undefined;
  else if (!previous) entry.createdAt = now;
}

export function saveEntry(db: Database, owner: string, key: string, version: number, input: Entry | null) {
  return writeWorkspace(db, owner, async (tx) => {
    const previous = await findEntry(tx, owner, key);
    if ((previous?.version ?? 0) !== version) return null;

    const now = Date.now();
    const entry = input && { ...input };
    if (entry && !(await ownsReferences(tx, owner, [entry]))) return "invalid" as const;
    if (!entry && (key.startsWith("lab-") || key.startsWith("topic-"))) {
      if (await hasChildren(tx, owner, key.startsWith("lab-") ? "labId" : "topicId", key)) return null;
    }

    if (!entry || hasRecordTime(entry)) {
      const prev = previous
        ? readEntry(previous) ?? undefined
        : defaults("").find((record) => record.id === key);
      if (entry) keepCreationDate(entry, prev, previous, now);
      if (prev) await keepPrevious(tx, owner, key, prev, entry);
    }

    const nextVersion = version + 1;
    await putEntries(tx, owner, now, [{ key, version: nextVersion, entry }]);
    if (entry && hasRecordTime(entry) && (entry.kind === "card" || !entry.createdAt)) entry.updatedAt = now;
    return { version: nextVersion, entry };
  });
}

// Keep canvases attached to their activity IDs so recovery also restores them.
export function removeLabTree(db: Database, owner: string, key: string, expected: Record<string, number>) {
  return writeWorkspace(db, owner, async (tx) => {
    const { items, versions } = materialize("", await listEntries(tx, owner));
    const labs = buildLabs(items, items.filter((entry) => entry.kind === "card"));
    const targets = labRemoval(labs, key, items);
    if (
      !targets.length || targets.length !== Object.keys(expected).length ||
      targets.some((entry) => !Object.hasOwn(expected, entry.id) || expected[entry.id] !== (versions[entry.id] || 0))
    ) return null;

    const now = Date.now();
    const removed = targets.map((entry) => ({ key: entry.id, version: (versions[entry.id] || 0) + 1, entry: null }));
    await rememberAll(tx, owner, now, targets.map((entry) => ({ kind: "trash", ref: entry.id, title: entry.name, data: entry })));
    await putEntries(tx, owner, now, removed);
    return Object.fromEntries(removed.map(({ key, version }) => [key, version]));
  });
}
