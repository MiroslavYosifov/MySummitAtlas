import type { Session } from "../db/transaction";
import { findPlan } from "../plan/repository";
import { findEntries, listEntries } from "./repository";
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
  const rows = keys.has("topic-unfiled")
    ? await listEntries(tx, owner)
    : await findEntries(tx, owner, keys);
  const current = new Map(materialize("", rows).items.map((e) => [e.id, e]));
  for (const e of entries) current.set(e.id, e);
  let nextPlan = plan;
  if (!nextPlan && keys.has(simID)) {
    const saved = await findPlan(tx, owner);
    if (saved) nextPlan = JSON.parse(saved.data);
  }
  const index = linkIndex([...current.values()], nextPlan);
  return !checkReferences(entries, plan, index).invalid;
}
