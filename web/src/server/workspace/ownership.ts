import { sql } from "drizzle-orm";
import type { Session } from "../db/transaction";
import type { Plan } from "@/shared/plan/model";
import { materialize, simID, type Entry } from "@/shared/workspace/model";
import { checkReferences, linkIndex } from "@/shared/workspace/references";

// Composite targets are stored inside the owning course, project or lab.
function rootKey(ref: string) {
  const [kind, owner, child] = ref.split(":");
  if (kind === "task") return owner;
  if (kind === "decision") return child ? owner : simID;
  return kind.replace(/^read-/, "topic-");
}

// Called under the same per-owner transaction lock as the write, including archive imports.
// Never resolve a reference by looking up its key across owners.
export async function ownsReferences(tx: Session, owner: string, entries: Entry[], plan?: Plan) {
  // With no index, every external reference is unresolved. Skip reads for unlinked edits.
  const { missing } = checkReferences(entries, plan);
  if (!missing.size) return true;
  const keys = new Set([...missing].map(rootKey));
  // The virtual lab is derived from legacy activities without a parent.
  const scope = keys.has("topic-unfiled")
    ? sql`TRUE`
    : sql`entry_key IN (SELECT jsonb_array_elements_text(${JSON.stringify([...keys])}::jsonb))`;
  const { rows } = await tx.execute<{ key: string; version: number; data: string | null }>(sql`
    SELECT entry_key AS key,version,data FROM summit.workspace_entries WHERE owner=${owner} AND ${scope}
  `);
  const current = new Map(materialize("", rows).items.map((e) => [e.id, e]));
  for (const e of entries) current.set(e.id, e);
  let nextPlan = plan;
  if (!nextPlan && keys.has(simID)) {
    const {
      rows: [saved],
    } = await tx.execute<{ data: string }>(sql`
      SELECT data FROM summit.plans WHERE owner=${owner}
    `);
    if (saved) nextPlan = JSON.parse(saved.data);
  }
  const index = linkIndex([...current.values()], nextPlan);
  return !checkReferences(entries, plan, index).invalid;
}
