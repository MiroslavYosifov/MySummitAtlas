import { sql } from "drizzle-orm";
import type { Language } from "@/shared/languages";
import { defaults, type Entry } from "@/shared/workspace/model";
import { parent } from "@/shared/workspace/catalog";
import { writeWorkspace, type Database } from "../db/transaction";
import { remember } from "../recovery/storage";
import { retiredTutorialIds, tutorialId, tutorial, tutorialReleaseMarker } from "./tutorial";

export function initializeTutorial(
  db: Database,
  owner: string,
  language: Language,
  newRegistration: boolean,
  name: string,
) {
  if (!newRegistration) return;
  return writeWorkspace(db, owner, async (tx) => {
    const now = Date.now();
    // Check under the owner lock. Even a tombstone marks an existing workspace.
    const {
      rows: [state],
    } = await tx.execute<{ populated: boolean }>(sql`
      SELECT (
        EXISTS (SELECT 1 FROM summit.workspace_entries WHERE owner=${owner})
        OR EXISTS (SELECT 1 FROM summit.plans WHERE owner=${owner})
        OR EXISTS (SELECT 1 FROM summit.lab_canvases WHERE owner=${owner})
      ) AS populated
    `);
    if (state.populated) return;
    // Both starter paths use English independently of the workspace UI language.
    const { entries, canvases } = tutorial("en", now);

    const records = new Map<string, Entry | null>(entries.map((entry) => [entry.id, entry]));
    const lessonRef = tutorialId + ":intro";
    records.set("project-octopus-fieldwork", {
      kind: "project", id: "project-octopus-fieldwork", name: "Octopus field notes",
      details: "", date: "", url: "", tone: "teal", archived: false, pin: false, createdAt: now,
      todos: [{ id: "explore-anatomy", title: "Identify three external features of an octopus",
        summary: "Open the Outside view and select three labels.", status: "In progress",
        priority: "Medium", date: "", lessonRef }],
    });
    records.set(tutorialReleaseMarker, null);

    // Defaults are virtual. Null overrides also hide them from ownership checks and recovery.
    for (const entry of defaults(name)) {
      if (
        entry.kind === "course" ||
        (entry.kind === "card" &&
          (entry.type === "note" || entry.type === "exercise" || parent(entry.type) === "labs"))
      ) {
        records.set(entry.id, null);
      }
      // Keep the first installation date even after a sample has been edited.
      if (
        entry.kind === "card" &&
        parent(entry.type) === "knowledge" &&
        entry.type !== "note" &&
        entry.type !== "exercise"
      ) {
        records.set(entry.id, { ...entry, createdAt: now });
      }
      if (entry.kind === "graph") records.set(entry.id, { ...entry, pairs: [] });
      if (entry.kind === "profile")
        records.set(entry.id, {
          ...entry,
          language,
          focus: [lessonRef],
          order: { ...entry.order, courses: entries.filter((e) => e.kind === "course").map((c) => c.id) },
        });
    }
    const rows = Array.from(
      records,
      ([key, entry]) => sql`(${owner},${key},1,${now},${entry ? JSON.stringify(entry) : null})`,
    );
    await tx.execute(sql`
      INSERT INTO summit.workspace_entries (owner,entry_key,version,updated,data)
      VALUES ${sql.join(rows, sql`, `)}
    `);
    await tx.execute(sql`
      INSERT INTO summit.lab_canvases (owner,card,canvas,title,data,revision,updated)
      VALUES ${sql.join(
        canvases.map(
          (canvas) =>
            sql`(${owner},${canvas.card},${crypto.randomUUID()},${canvas.title},${JSON.stringify(canvas.history)},1,${now})`,
        ),
        sql`, `,
      )}
    `);
  });
}

/** Install the current starter tutorial for accounts created before this release. */
export function ensureTutorial(db: Database, owner: string) {
  return writeWorkspace(db, owner, async (tx) => {
    const { rows: [marker] } = await tx.execute(sql`
      SELECT 1 FROM summit.workspace_entries WHERE owner=${owner} AND entry_key=${tutorialReleaseMarker}
    `);
    if (marker) return;
    const now = Date.now();
    const retired = [...retiredTutorialIds];
    const { rows: old } = await tx.execute<{ key: string; version: number; data: string | null }>(sql`
      SELECT entry_key AS key,version,data FROM summit.workspace_entries
      WHERE owner=${owner} AND entry_key IN (${sql.join(retired.map((id) => sql`${id}`), sql`, `)})
    `);
    for (const row of old) {
      if (row.data) {
        const entry = JSON.parse(row.data) as Entry;
        await remember(tx, owner, "trash", row.key, "name" in entry ? entry.name : row.key, entry);
      }
      await tx.execute(sql`
        UPDATE summit.workspace_entries SET version=${row.version + 1},updated=${now},data=NULL
        WHERE owner=${owner} AND entry_key=${row.key}
      `);
    }
    const { entries, canvases } = tutorial("en", now);
    for (const entry of entries) {
      await tx.execute(sql`
        INSERT INTO summit.workspace_entries (owner,entry_key,version,updated,data)
        VALUES (${owner},${entry.id},1,${now},${JSON.stringify(entry)})
        ON CONFLICT (owner,entry_key) DO NOTHING
      `);
    }
    for (const canvas of canvases) {
      const { rows: [existing] } = await tx.execute(sql`
        SELECT 1 FROM summit.lab_canvases WHERE owner=${owner} AND card=${canvas.card} LIMIT 1
      `);
      if (!existing) await tx.execute(sql`
        INSERT INTO summit.lab_canvases (owner,card,canvas,title,data,revision,updated)
        VALUES (${owner},${canvas.card},${crypto.randomUUID()},${canvas.title},${JSON.stringify(canvas.history)},1,${now})
      `);
    }
    await tx.execute(sql`
      INSERT INTO summit.workspace_entries (owner,entry_key,version,updated,data)
      VALUES (${owner},${tutorialReleaseMarker},1,${now},NULL)
      ON CONFLICT (owner,entry_key) DO NOTHING
    `);
  });
}
