import { sql } from "drizzle-orm";
import type { Language } from "@/shared/languages";
import { defaults, type Entry } from "@/shared/workspace/model";
import { parent } from "@/shared/workspace/catalog";
import { writeWorkspace, type Database } from "../db/transaction";
import { tutorial } from "./tutorial";

export function initializeTutorial(
  db: Database,
  owner: string,
  language: Language,
  newRegistration: boolean,
  name: string,
) {
  return writeWorkspace(db, owner, async (tx) => {
    const now = Date.now();
    const { entries, canvas } = tutorial(language, now);
    const ids = JSON.stringify(entries.map((entry) => entry.id));
    // Check again under the owner lock. Even a deleted record marks a previous installation.
    const {
      rows: [state],
    } = await tx.execute<{ installed: boolean; populated: boolean }>(sql`
      SELECT EXISTS (
        SELECT 1 FROM summit.workspace_entries WHERE owner=${owner}
          AND entry_key IN (SELECT jsonb_array_elements_text(${ids}::jsonb))
      ) AS installed, (
        EXISTS (SELECT 1 FROM summit.workspace_entries WHERE owner=${owner})
        OR EXISTS (SELECT 1 FROM summit.plans WHERE owner=${owner})
        OR EXISTS (SELECT 1 FROM summit.lab_canvases WHERE owner=${owner})
      ) AS populated
    `);
    if (state.installed) return;

    const records = new Map<string, Entry | null>(entries.map((entry) => [entry.id, entry]));
    if (newRegistration && !state.populated) {
      // Defaults are virtual. Null overrides also hide them from ownership checks and recovery.
      for (const entry of defaults(name)) {
        if (
          entry.kind === "course" ||
          (entry.kind === "card" && (entry.type === "note" || entry.type === "exercise" || parent(entry.type) === "labs"))
        ) {
          records.set(entry.id, null);
        }
        // Keep the first installation date even after a sample has been edited.
        if (entry.kind === "card" && parent(entry.type) === "knowledge" && entry.type !== "note" && entry.type !== "exercise") {
          records.set(entry.id, { ...entry, createdAt: now });
        }
        if (entry.kind === "graph") records.set(entry.id, { ...entry, pairs: [] });
        if (entry.kind === "profile") records.set(entry.id, { ...entry, language });
      }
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
      VALUES (${owner},${canvas.card},${crypto.randomUUID()},${canvas.title},${JSON.stringify(canvas.history)},1,${now})
    `);
  });
}
