import { sql } from "drizzle-orm";
import type { Plan } from "@/shared/plan/model";
import type { Session } from "../db/transaction";

export type PlanRow = { revision: number; updated: string; data: string };

export async function findPlan(db: Session, owner: string): Promise<PlanRow | undefined> {
  const { rows } = await db.execute<PlanRow>(sql`
    SELECT revision,data,updated FROM summit.plans WHERE owner=${owner}
  `);
  return rows[0];
}

/** The plan, only when the browser has a different revision. */
export async function findChangedPlan(db: Session, owner: string, revision: number): Promise<PlanRow | undefined> {
  const { rows } = await db.execute<PlanRow>(sql`
    SELECT revision,data,updated FROM summit.plans WHERE owner=${owner} AND revision<>${revision}
  `);
  return rows[0];
}

export async function putPlan(tx: Session, owner: string, now: number, revision: number, plan: Plan) {
  await tx.execute(sql`
    INSERT INTO summit.plans (owner,revision,data,updated) VALUES (${owner},${revision},${JSON.stringify(plan)},${now})
    ON CONFLICT (owner) DO UPDATE SET revision=excluded.revision,data=excluded.data,updated=excluded.updated
  `);
}

/** Overwrite the plan with a newer revision, whatever its current revision is. */
export async function replacePlan(tx: Session, owner: string, now: number, plan: Plan) {
  await tx.execute(sql`
    INSERT INTO summit.plans AS current (owner,revision,data,updated) VALUES (${owner},1,${JSON.stringify(plan)},${now})
    ON CONFLICT (owner) DO UPDATE SET revision=current.revision+1,data=excluded.data,updated=excluded.updated
  `);
}
