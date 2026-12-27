import "server-only";
import { eq, asc } from "drizzle-orm";
import { getDb } from "../db";
import { workspaceEntries } from "../db/schema";
import { getWorkspaceUser } from "../auth/session";
import { readPlan } from "../plan/store";
import { tutorialId } from "./tutorial";
import { registrationLanguage } from "@/shared/registration";
import { initializeTutorial } from "./initialize-tutorial";
import { cleanWorkspace } from "@/shared/workspace/references";
import { materialize, type Workspace } from "@/shared/workspace/model";

export async function partition(owner: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(owner));
  return Array.from(new Uint8Array(buf))
    .slice(0, 16)
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}
export async function readWorkspace(owner: string): Promise<Workspace> {
  const db = getDb();
  const loadRows = () =>
    db
      .select({
        key: workspaceEntries.key,
        data: workspaceEntries.data,
        updated: workspaceEntries.updated,
        version: workspaceEntries.version,
      })
      .from(workspaceEntries)
      .where(eq(workspaceEntries.owner, owner))
      .orderBy(asc(workspaceEntries.updated), asc(workspaceEntries.key));
  const [user, snapshot, stored] = await Promise.all([getWorkspaceUser(), readPlan(owner), loadRows()]);
  const candidate = user?.fullName?.trim().split(/\s+/)[0] || "";
  const firstName = /^(miro(slav)?|миро(слав)?)$/i.test(candidate) ? "Миро" : candidate;
  let rows = stored;
  if (user?.userId === owner && !stored.some((row) => row.key === tutorialId)) {
    const profile = stored.find((row) => row.key === "profile")?.data;
    const language = profile ? JSON.parse(profile).language : undefined;
    await initializeTutorial(
      db,
      owner,
      registrationLanguage(language ?? user.language),
      user.tutorialRegistration,
      firstName.slice(0, 40),
    );
    rows = await loadRows();
  }
  return cleanWorkspace({
    account: await partition(owner),
    library: materialize(firstName.slice(0, 40), rows, !user?.freshStart),
    snapshot,
  });
}
