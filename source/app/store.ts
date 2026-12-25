import { getChatGPTUser } from "./chatgpt-auth";
import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { plans } from "../db/schema";
import { seed } from "./seed";
import type { Snapshot } from "./model";

export async function identity() {
  const who = await getChatGPTUser();
  return who?.userId || (process.env.NODE_ENV === "development" ? "local-preview" : null);
}
export async function readPlan(owner: string): Promise<Snapshot> {
  const row = await getDb().select().from(plans).where(eq(plans.owner, owner)).get();
  return row ? { plan: JSON.parse(row.data), revision: row.revision } : { plan: seed, revision: 0 };
}
