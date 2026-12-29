import type { Database } from "../db/transaction";
import { ensureTutorial, retirePredefinedLabs } from "./initialize-tutorial";
import { listEntries, type EntryRow } from "./repository";
import { predefinedLabsMarker, tutorialReleaseMarker } from "./tutorial";

type Upgrade = { marker: string; run: (db: Database, owner: string) => Promise<void> };

// One-time changes to accounts created before a release, oldest first. Each takes the owner lock,
// checks its marker again there and saves the marker in the same transaction as its changes.
const upgrades: Upgrade[] = [
  { marker: tutorialReleaseMarker, run: ensureTutorial },
  { marker: predefinedLabsMarker, run: retirePredefinedLabs },
];

/** Apply the missing upgrades and return the current rows. */
export async function upgradeWorkspace(db: Database, owner: string, rows: EntryRow[]) {
  for (const { marker, run } of upgrades) {
    if (rows.some((row) => row.key === marker)) continue;
    await run(db, owner);
    rows = await listEntries(db, owner);
  }
  return rows;
}
