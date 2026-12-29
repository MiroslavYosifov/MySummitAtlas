import type { CanvasAction } from "@/shared/contracts/labs";
import { parent, type Card } from "@/shared/workspace/catalog";
import { defaults } from "@/shared/workspace/model";
import {
  activeVersion,
  nextVersionNumber,
  type Access,
  type History,
  type LabCover,
  type LabState,
} from "@/shared/labs/types";
import type { AIContext } from "../ai/run";
import { writeWorkspace, type Session } from "../db/transaction";
import { remember } from "../recovery/repository";
import { Refusal } from "../refusal";
import { findEntry } from "../workspace/repository";
import { append, lastSource } from "./history";
import {
  createCanvas,
  deleteCanvas,
  findCanvas,
  findCoverCanvas,
  findIdleHistory,
  listCanvases,
  updateCanvas,
  updateHistory,
} from "./repository";
import { sample } from "./sample";

type LabContext = AIContext & { access: Access };
type Target = { card: string; canvas: string; revision: number };

export const canvasConflict = () =>
  new Refusal("conflict", "Платното е променено в друг раздел. Обнови го, преди да продължиш.");

async function findActivity(db: Session, owner: string, id: string) {
  const found = await findEntry(db, owner, id);
  const card = found
    ? found.data
      ? JSON.parse(found.data)
      : null
    : defaults("").find((item) => item.id === id);
  return card?.kind === "card" && card.id === id && parent(card.type) === "labs" ? (card as Card) : null;
}

export async function requireActivity(db: Session, owner: string, id: string) {
  const card = await findActivity(db, owner, id);
  if (!card) throw new Refusal("not_found", "Задачата не е намерена в Labs.");
  return card;
}

/** All canvases of an activity and the full history of the selected one. */
export async function viewCanvas(
  { db, owner, access, usage }: LabContext,
  card: string,
  selected?: string | null,
): Promise<LabState> {
  const items = await listCanvases(db, owner, card);
  if (selected && !items.some((r) => r.canvas === selected))
    throw new Refusal("not_found", "Това платно вече не е налично в задачата. Отвори останалите платна.");
  const canvas = selected || items[0]?.canvas;
  const row = canvas ? await findCanvas(db, { owner, card, canvas }) : null;
  const history: History = row ? JSON.parse(row.data) : { versions: [], turns: [] };
  delete history.cover;
  return {
    card,
    items,
    active: row ? { canvas: row.canvas, title: row.title, revision: row.revision, ...history } : null,
    access,
    usage: access === "ready" || access === "no-key" ? await usage() : null,
  };
}

/** The picture the user chose last, otherwise the one of the first visualization made in the lab. */
export async function findCover({ db, owner }: LabContext, cards: string[]): Promise<LabCover> {
  const found = await findCoverCanvas(db, owner, cards);
  const row = found && (await findCanvas(db, { owner, ...found }));
  if (!row) return {};
  const history: History = JSON.parse(row.data);
  if (history.cover) return { image: history.cover.image };
  return { canvas: { ...found, revision: row.revision, source: lastSource(history) } };
}

/** Load a canvas for a change. Refuses when the browser has an older revision. */
export async function openCanvas({ db, owner }: AIContext, { card: id, canvas, revision }: Target) {
  const card = await requireActivity(db, owner, id);
  const key = { owner, card: id, canvas };
  const row = await findCanvas(db, key);
  if (!row || row.revision !== revision) throw canvasConflict();
  return { card, key, row, history: JSON.parse(row.data) as History };
}

type Action<Op extends CanvasAction["op"]> = Extract<CanvasAction, { op: Op }>;

async function create({ db, owner }: LabContext, a: Action<"create">) {
  await requireActivity(db, owner, a.card);
  if (a.revision !== 0) throw canvasConflict();
  const history: History = { turns: [], versions: [] };
  if (a.example) append(history, sample, "Пример");
  const created = await writeWorkspace(db, owner, async (tx) => {
    // The activity may have been deleted since the first check.
    if (!(await findActivity(tx, owner, a.card))) return false;
    return createCanvas(tx, { owner, card: a.card, canvas: a.canvas }, a.title, history, Date.now());
  });
  if (!created) throw new Refusal("capacity", "Неуспешно създаване. Лимитът е 12 платна на задача.");
}

// The picture is not part of the visualization's history, so its revision stays the same.
async function setCover({ db, owner }: LabContext, a: Action<"cover">) {
  await requireActivity(db, owner, a.card);
  const key = { owner, card: a.card, canvas: a.canvas };
  const now = Date.now();
  const saved = await writeWorkspace(db, owner, async (tx) => {
    const history = await findIdleHistory(tx, key, a.revision, now);
    if (!history) return false;
    // A picture made in the background never replaces one that is already there.
    if (a.auto && history.cover) return true;
    history.cover = { image: a.image, picked: a.auto ? undefined : now };
    await updateHistory(tx, key, history);
    return true;
  });
  if (!saved) throw canvasConflict();
}

async function remove(context: LabContext, a: Action<"remove">) {
  const { db, owner } = context;
  const { key, row, history } = await openCanvas(context, a);
  const removed = await writeWorkspace(db, owner, async (tx) => {
    if (!(await deleteCanvas(tx, key, a.revision, Date.now()))) return false;
    await remember(tx, owner, "canvas", a.card, row.title, {
      card: a.card,
      canvas: a.canvas,
      title: row.title,
      ...history,
    });
    return true;
  });
  if (!removed) throw canvasConflict();
}

function changeVersion(history: History, a: Action<"restore" | "selectVersion" | "deleteVersion">) {
  if (!history.versions.some((v) => v.n === a.n)) throw new Refusal("not_found", "Тази версия вече не е налична.");
  // Keep the high-water mark even if the user deletes the last-created version.
  history.nextVersion = nextVersionNumber(history);
  if (a.op !== "deleteVersion") {
    history.currentVersion = a.n;
    return;
  }
  const current = activeVersion(history)?.n;
  if (current === a.n) throw new Refusal("conflict", "Избери друга текуща версия, преди да изтриеш тази.");
  history.currentVersion = current;
  history.versions = history.versions.filter((v) => v.n !== a.n);
}

async function edit(
  context: LabContext,
  a: Action<"rename" | "save" | "restore" | "selectVersion" | "deleteVersion">,
) {
  const { db, owner } = context;
  const { key, row, history } = await openCanvas(context, a);
  if (a.op === "save") append(history, a.source, "Ръчна редакция");
  else if (a.op !== "rename") changeVersion(history, a);
  const title = a.op === "rename" ? a.title : row.title;
  // The revision is checked again in the update, which also covers parallel browser tabs.
  const saved = await writeWorkspace(db, owner, (tx) =>
    updateCanvas(tx, key, a.revision, { title, history, whenIdle: true }),
  );
  if (!saved) throw canvasConflict();
}

/** Apply a change that does not use AI and return the new state. */
export async function changeCanvas(context: LabContext, a: CanvasAction): Promise<LabState> {
  if (a.op === "remove") {
    await remove(context, a);
    return viewCanvas(context, a.card);
  }
  if (a.op === "create") await create(context, a);
  else if (a.op === "cover") await setCover(context, a);
  else await edit(context, a);
  return viewCanvas(context, a.card, a.canvas);
}
