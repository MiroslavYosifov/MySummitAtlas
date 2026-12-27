import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { plans } from "../db/schema";
import { emptyPlan } from "@/shared/plan/model";
import type { Snapshot } from "@/shared/plan/model";

export async function readPlan(owner: string): Promise<Snapshot> {
  const [row] = await getDb().select().from(plans).where(eq(plans.owner, owner)).limit(1);
  return row ? { plan: JSON.parse(row.data), revision: row.revision } : { plan: emptyPlan(), revision: 0 };
}
