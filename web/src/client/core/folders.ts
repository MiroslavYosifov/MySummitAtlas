import { looseLab, newLab, type Lab, type Topic } from "@/shared/labs/labTree";
import { parent, type Card, type Folder } from "@/shared/workspace/catalog";
import { idFor } from "@/shared/workspace/model";
import type { Context } from "./context";
import { t } from "../i18n";

/** Records that can be kept in a folder: everything in the knowledge base, and labs. */
export type Filed = Card | Topic;
export type FolderSection = "knowledge" | "labs";
type AnyFolder = Folder | Lab;

/** The folder of the records that are in no other one. It is only shown and never saved. */
export const defaultFolder = { id: "default", name: "Default" };

export const sectionOf = (item: Filed): FolderSection => (item.kind === "topic" ? "labs" : "knowledge");

export function foldersIn(ctx: Context, section: FolderSection): AnyFolder[] {
  // The lab folder for older records is virtual and means "not in a folder".
  return section === "labs" ? ctx.labs.labs.filter((lab) => lab.created) : ctx.folders;
}

/** The ID of the folder that holds a record, or "" when there is none. */
export function folderOf(ctx: Context, item: Filed) {
  if (item.kind === "card") return ctx.folders.some((f) => f.id === item.folder) ? item.folder! : "";
  const lab = ctx.labs.labOf(item);
  return lab?.created ? lab.id : "";
}

export const sameName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase("bg") === b.trim().toLocaleLowerCase("bg");

const isStudyRef = (id: string) => id.startsWith("course-");

/** A learning path has one folder for all its topics, so the folders do not grow with every topic. */
const pathOf = (ref: string) => ref.split(":")[0];

/** What a record added from `ref` will be kept in: a folder that exists, or the name of a new one. */
export function studyFolder(ctx: Context, section: FolderSection, ref: string) {
  const path = ctx.courses.find((c) => c.id === pathOf(ref));
  if (!path) return;
  const list = foldersIn(ctx, section);
  const made = list.find((f) => f.ref === path.id);
  if (made) return { ref: path.id, name: made.name, folder: made };
  const named = (name: string) => list.find((f) => sameName(f.name, name));
  const taken = named(path.name);
  // A folder that the person made with this name becomes the folder of the path.
  if (taken && !taken.ref) return { ref: path.id, name: taken.name, folder: taken };
  // Another path, or a topic from when topics had folders, can have the same name.
  let name = path.name;
  for (let n = 2; named(name); n++) name = path.name.slice(0, 110) + " " + n;
  return { ref: path.id, name };
}

export function newFolder(section: FolderSection, name = "", ref?: string): AnyFolder {
  return section === "labs"
    ? { ...newLab(), name, ...(ref ? { ref } : {}) }
    : { kind: "folder", id: idFor("folder"), name, created: Date.now(), ...(ref ? { ref } : {}) };
}

/** Finds or makes the folder of a learning path. Returns null if it could not be saved. */
async function ensureStudyFolder(ctx: Context, section: FolderSection, ref: string) {
  const target = studyFolder(ctx, section, ref);
  if (!target) return undefined;
  if (target.folder?.ref) return target.folder;
  const folder = target.folder
    ? { ...target.folder, ref: target.ref }
    : newFolder(section, target.name, target.ref);
  return (await ctx.api.store(folder, "")) ? folder : null;
}

export const putInFolder = <T extends Filed>(item: T, folder: string): T =>
  item.kind === "topic" ? { ...item, labId: folder || looseLab } : { ...item, folder: folder || undefined };

/**
 * Chooses the folder of a record that is about to be added. A folder the person chose stays.
 * Otherwise the record goes to the folder of its learning path, and without a path it stays outside.
 */
export async function fileNew<T extends Filed>(ctx: Context, item: T, link?: string) {
  if (item.kind === "card" && parent(item.type) !== "knowledge") return { item };
  if (folderOf(ctx, item)) return { item };
  const ref = item.lessonRef ?? (link && isStudyRef(link) ? link : undefined);
  if (!ref) return { item };
  const folder = await ensureStudyFolder(ctx, sectionOf(item), ref);
  if (folder === null) return null;
  return folder ? { item: putInFolder(item, folder.id), folder: folder.name } : { item };
}

/** After new links are saved, records that are in no folder go to the folder of the learning path. */
export async function fileLinked(ctx: Context, id: string, added: string[]) {
  const find = (key: string): Filed | undefined => {
    const card = ctx.cards.find((c) => c.id === key && parent(c.type) === "knowledge");
    const item = card ?? ctx.labs.topics.find((topic) => topic.id === key && topic.created);
    return item && !folderOf(ctx, item) ? item : undefined;
  };
  const ref = isStudyRef(id) ? id : added.find(isStudyRef);
  if (!ref) return;
  const items = (isStudyRef(id) ? added : [id]).flatMap((key) => find(key) ?? []);
  for (const section of ["knowledge", "labs"] as const) {
    const list = items.filter((item) => sectionOf(item) === section);
    if (!list.length) continue;
    const folder = await ensureStudyFolder(ctx, section, ref);
    if (!folder) return;
    const message = t("Добавено в папка") + " „" + folder.name + "“";
    for (const item of list) if (!(await ctx.api.store(putInFolder(item, folder.id), message))) return;
  }
}
