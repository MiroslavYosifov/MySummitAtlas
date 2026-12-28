import type { Language } from "@/shared/languages";
import { defaults, type Entry } from "@/shared/workspace/model";
import { parent } from "@/shared/workspace/catalog";
import { writeWorkspace, type Database } from "../db/transaction";
import { hasCanvases, replaceCanvases } from "../labs/repository";
import { findPlan } from "../plan/repository";
import { remember } from "../recovery/repository";
import { addMissingEntries, findEntries, findEntry, hasEntries, putEntries, replaceEntries } from "./repository";
import {
  predefinedLabsMarker,
  retiredDefaultLabIds,
  retiredTutorialIds,
  retiredTutorialLabIds,
  tutorialId,
  tutorial,
  tutorialReleaseMarker,
} from "./tutorial";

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
    // Both starter paths use English independently of the workspace UI language.
    const { entries, canvases } = tutorial("en", now);

    const records = new Map<string, Entry | null>(entries.map((entry) => [entry.id, entry]));
    const lessonRef = tutorialId + ":intro";
    records.set("project-octopus-fieldwork", {
      kind: "project", id: "project-octopus-fieldwork", name: "Octopus field notes",
      details: "", date: "", url: "", tone: "teal", archived: false, pin: false, createdAt: now,
      todos: [{ id: "explore-anatomy", title: "Identify three external features of an octopus",
        summary: "Open the Outside view and select three labels.", status: "In progress",
        priority: "Medium", date: "", lessonRef }],
    });
    records.set(tutorialReleaseMarker, null);
    records.set(predefinedLabsMarker, null);

    // Defaults are virtual. Null overrides also hide them from ownership checks and recovery.
    for (const entry of defaults(name)) {
      if (
        entry.kind === "course" ||
        (entry.kind === "card" &&
          (entry.type === "note" || entry.type === "exercise" || parent(entry.type) === "labs"))
      ) {
        records.set(entry.id, null);
      }
      // Keep the first installation date even after a sample has been edited.
      if (
        entry.kind === "card" &&
        parent(entry.type) === "knowledge" &&
        entry.type !== "note" &&
        entry.type !== "exercise"
      ) {
        records.set(entry.id, { ...entry, createdAt: now });
      }
      if (entry.kind === "graph") records.set(entry.id, { ...entry, pairs: [] });
      if (entry.kind === "profile")
        records.set(entry.id, {
          ...entry,
          language,
          focus: [lessonRef],
          order: { ...entry.order, courses: entries.filter((e) => e.kind === "course").map((c) => c.id) },
        });
    }
    await addMissingEntries(tx, owner, now, records);
    await replaceCanvases(tx, owner, now, canvases.map((canvas) => ({ ...canvas, canvas: crypto.randomUUID() })));
  });
}

/** Install the current starter tutorial for accounts created before this release. */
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
    const { entries, canvases } = tutorial("en", now);
    const added = new Map<string, Entry | null>(entries.map((entry) => [entry.id, entry]));
    await addMissingEntries(tx, owner, now, added.set(tutorialReleaseMarker, null));
    for (const canvas of canvases) {
      if (await hasCanvases(tx, owner, canvas.card)) continue;
      await replaceCanvases(tx, owner, now, [{ ...canvas, canvas: crypto.randomUUID() }]);
    }
  });
}

/** Leave the octopus as the only predefined lab for accounts created before this release. */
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
