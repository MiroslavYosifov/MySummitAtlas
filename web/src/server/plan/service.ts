import type { Plan, Snapshot } from "@/shared/plan/model";
import { emptyPlan } from "@/shared/plan/model";
import { readStoredPlan, simID } from "@/shared/workspace/model";
import { writeWorkspace, type Database, type Session } from "../db/transaction";
import { remember } from "../recovery/repository";
import { ownsReferences } from "../workspace/ownership";
import { findPlan, putPlan } from "./repository";

export async function readPlan(db: Session, owner: string): Promise<Snapshot> {
  const row = await findPlan(db, owner);
  return row ? { plan: readStoredPlan(row), revision: row.revision } : { plan: emptyPlan(), revision: 0 };
}

export function savePlan(db: Database, owner: string, revision: number, plan: Plan) {
  return writeWorkspace(db, owner, async (tx) => {
    const previous = await findPlan(tx, owner);
    if ((previous?.revision ?? 0) !== revision) return null;
    if (!(await ownsReferences(tx, owner, [], plan))) return "invalid" as const;
    const previousPlan = previous && readStoredPlan(previous);
    const now = Date.now();
    const createdAt = previous ? previousPlan?.createdAt : now;
    const removed = (previousPlan?.tasks ?? []).filter((task) => !plan.tasks.some((next) => task.id === next.id));
    if (removed.length) await remember(tx, owner, "task", simID, removed[0].title, removed);
    const nextRevision = revision + 1;
    await putPlan(tx, owner, now, nextRevision, { ...plan, createdAt });
    return { revision: nextRevision, createdAt, updatedAt: createdAt ? undefined : now };
  });
}
