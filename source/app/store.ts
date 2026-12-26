import "server-only";
import { getWorkspaceUser } from "../server/auth";
import { eq } from "drizzle-orm";
import { getDb } from "../server/db";
import { plans } from "../server/db/schema";
import { seed } from "./seed";
import type { Snapshot } from "./model";

export async function identity() {
  return (await getWorkspaceUser())?.userId ?? null;
}
export async function readPlan(owner: string): Promise<Snapshot> {
  const [row] = await getDb().select().from(plans).where(eq(plans.owner, owner)).limit(1);
  return row ? { plan: JSON.parse(row.data), revision: row.revision } : { plan: seed, revision: 0 };
}
