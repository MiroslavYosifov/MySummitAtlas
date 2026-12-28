import "server-only";
import { getDb } from "../db";
import { getWorkspaceUser } from "../auth/session";
import { readPlan } from "../plan/service";
import { registrationLanguage } from "@/shared/registration";
import { initializeTutorial } from "./initialize-tutorial";
import { listEntries } from "./repository";
import { upgradeWorkspace } from "./upgrades";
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
  const [user, snapshot, stored] = await Promise.all([
    getWorkspaceUser(),
    readPlan(db, owner),
    listEntries(db, owner),
  ]);
  const candidate = user?.fullName?.trim().split(/\s+/)[0] || "";
  const firstName = /^(miro(slav)?|миро(слав)?)$/i.test(candidate) ? "Миро" : candidate;
  let rows = stored;
  if (user?.userId === owner && user.tutorialRegistration && !stored.length) {
    await initializeTutorial(
      db,
      owner,
      registrationLanguage(user.language),
      user.tutorialRegistration,
      firstName.slice(0, 40),
    );
    rows = await listEntries(db, owner);
  }
  if (user?.userId === owner) rows = await upgradeWorkspace(db, owner, rows);
  return cleanWorkspace({
    account: await partition(owner),
    library: materialize(firstName.slice(0, 40), rows, !user?.freshStart),
    snapshot,
  });
}
