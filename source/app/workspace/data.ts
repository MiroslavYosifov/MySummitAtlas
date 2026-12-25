import { eq, asc } from "drizzle-orm";
import { getDb } from "../../db";
import { workspaceEntries } from "../../db/schema";
import { getChatGPTUser } from "../chatgpt-auth";
import { readPlan } from "../store";
import { materialize, type Workspace } from "./model";

export async function partition(owner: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(owner));
  return Array.from(new Uint8Array(buf))
    .slice(0, 16)
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}
export async function readWorkspace(owner: string): Promise<Workspace> {
  const [user, snapshot, rows] = await Promise.all([
    getChatGPTUser(),
    readPlan(owner),
    getDb()
      .select({
        key: workspaceEntries.key,
        data: workspaceEntries.data,
        version: workspaceEntries.version,
      })
      .from(workspaceEntries)
      .where(eq(workspaceEntries.owner, owner))
      .orderBy(asc(workspaceEntries.updated))
      .all(),
  ]);
  const candidate = user?.fullName?.trim().split(/\s+/)[0] || "";
  const firstName = /^(miro(slav)?|миро(слав)?)$/i.test(candidate) ? "Миро" : candidate;
  return {
    account: await partition(owner),
    library: materialize(
      firstName.slice(0, 40) || (process.env.NODE_ENV === "development" ? "Миро" : ""),
      rows,
    ),
    snapshot,
  };
}
