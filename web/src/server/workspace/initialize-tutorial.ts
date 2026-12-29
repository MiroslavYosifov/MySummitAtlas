import type { Language } from "@/shared/languages";
import { defaults, type Entry } from "@/shared/workspace/model";
import { writeWorkspace, type Database } from "../db/transaction";
import { hasCanvases } from "../labs/repository";
import { findPlan } from "../plan/repository";
import { remember } from "../recovery/repository";
import { addMissingEntries, findEntries, findEntry, hasEntries, putEntries, replaceEntries } from "./repository";
import {
  predefinedLabsMarker,
  retiredDefaultLabIds,
  retiredTutorialIds,
  retiredTutorialLabIds,
  tutorialReleaseMarker,
} from "./tutorial";

/** Start a new account empty, with only the introduction waiting to be opened. */
export function initializeTutorial(
  db: Database,
  owner: string,
  language: Language,
  newRegistration: boolean,
  name: string,
) {
  if (!newRegistration) return;
  return writeWorkspace(db, owner, async (tx) => {
    const now = Date.now();
    // Check under the owner lock. Even a tombstone marks an existing workspace.
    if ((await hasEntries(tx, owner)) || (await findPlan(tx, owner)) || (await hasCanvases(tx, owner))) return;
    const records = new Map<string, Entry | null>([
      [tutorialReleaseMarker, null],
      [predefinedLabsMarker, null],
    ]);
    // Defaults are virtual. Null overrides hide them, also from ownership checks and recovery.
    // The tutorial itself creates its records step by step in the browser.
    for (const entry of defaults(name)) {
      if (entry.kind === "graph") records.set(entry.id, { ...entry, pairs: [] });
      else if (entry.kind === "profile")
        records.set(entry.id, { ...entry, language, tutorial: { id: "mission-to-mars", version: 1, status: "new" } });
      else records.set(entry.id, null);
    }
    await addMissingEntries(tx, owner, now, records);
  });
}

/** Retire the oldest starter tutorials of accounts created before the anatomy release. */
export function ensureTutorial(db: Database, owner: string) {
  return writeWorkspace(db, owner, async (tx) => {
    if (await findEntry(tx, owner, tutorialReleaseMarker)) return;
    const now = Date.now();
    const old = await findEntries(tx, owner, retiredTutorialIds);
    for (const row of old) {
      if (row.data) {
        const entry = JSON.parse(row.data) as Entry;
        await remember(tx, owner, "trash", row.key, "name" in entry ? entry.name : row.key, entry);
      }
    }
    await putEntries(tx, owner, now, old.map(({ key, version }) => ({ key, version: version + 1, entry: null })));
    await addMissingEntries(tx, owner, now, new Map([[tutorialReleaseMarker, null]]));
  });
}

/** Move the other predefined labs to the trash for accounts created before this release. */
export function retirePredefinedLabs(db: Database, owner: string) {
  return writeWorkspace(db, owner, async (tx) => {
    if (await findEntry(tx, owner, predefinedLabsMarker)) return;
    const now = Date.now();
    const originals = new Map(defaults("").map((entry) => [entry.id, entry]));
    const retired = new Map<string, null>();
    for (const id of [...retiredTutorialLabIds, ...retiredDefaultLabIds]) {
      const row = await findEntry(tx, owner, id);
      // Defaults are virtual until they are edited, and a null row is already deleted.
      const entry = row ? row.data && (JSON.parse(row.data) as Entry) : originals.get(id);
      if (!entry) continue;
      // Built-in labs ship without canvases, so any canvas there is the person's own work.
      if (originals.has(id) && (await hasCanvases(tx, owner, id))) continue;
      await remember(tx, owner, "trash", id, "name" in entry ? entry.name : id, entry);
      retired.set(id, null);
    }
    await replaceEntries(tx, owner, now, retired);
    await addMissingEntries(tx, owner, now, new Map([[predefinedLabsMarker, null]]));
  });
}
