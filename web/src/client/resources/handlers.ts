import {
  Crosshair,
  FlaskConical,
  FolderInput,
  Link2,
  NotebookPen,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Share2,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { looseLab, newTopic, type Lab, type LabNode, type Topic } from "@/shared/labs/labTree";
import { card, parent, type Card, type Folder } from "@/shared/workspace/catalog";
import { idFor, simID, type Course, type Project } from "@/shared/workspace/model";
import type { Context, Modal, Removing } from "../core/context";
import { isFocused, toggleFocus } from "../core/focus";

export type Resource = Project | Course | LabNode | Card;
export type Pinnable = Project | Course | Topic | Card;

// Every resource menu shows its actions in this order.
export const actions = {
  edit: [Pencil, "Редактирай"],
  pin: [Pin, "Закачи"],
  unpin: [PinOff, "Откачи"],
  share: [Share2, "Сподели"],
  focus: [Crosshair, "Сложи на фокус"],
  unfocus: [Crosshair, "Махни от фокус"],
  link: [Link2, "Свържи записи"],
  task: [Plus, "Добави задача"],
  note: [NotebookPen, "Добави бележка"],
  lab: [FlaskConical, "Добави лаб"],
  move: [FolderInput, "Премести в папка"],
  delete: [Trash2, "Изтрий"],
} satisfies Record<string, [LucideIcon, string]>;

export type Action = keyof typeof actions;
// An action without a handler is not available and is left out of the menu.
export type Handlers = Partial<Record<Action, (() => void) | false>>;

export type Study = { courseId: string; lessonId: string };

function editor(
  item: Resource,
  options: { removing?: Removing; study?: Study } = {},
): Modal {
  const { removing, study } = options;
  if (item.id === simID && item.kind === "project") return { type: "planning", kind: "title", project: item };
  if (item.kind === "project") return { type: "project", entry: item, removing };
  if (item.kind === "course") return { type: "course", entry: item, removing };
  if (item.kind === "card") return { type: "record", entry: item, study, removing };
  if (item.kind === "lab") return { type: "folder", entry: item, removing: !!removing };
  return { type: "labNode", entry: item, removing };
}

export function togglePin(ctx: Context, item: Pinnable) {
  return ctx.api.store(
    item.id === simID ? { ...ctx.prefs, simPin: !item.pin } : { ...item, pin: !item.pin },
    "",
  );
}

export function focusHandlers(ctx: Context, id: string): Handlers {
  const toggle = () => void toggleFocus(ctx, id);
  return isFocused(ctx, id) ? { unfocus: toggle } : { focus: toggle };
}

/** A folder of labs can also be linked to other records. */
export const folderHandlers = (ctx: Context, entry: Folder | Lab): Handlers => ({
  edit: () => ctx.open({ type: "folder", entry }),
  link: entry.kind === "lab" && (() => ctx.open({ type: "connect", id: entry.id })),
  delete: () => ctx.open({ type: "folder", entry, removing: true }),
});

export function resourceHandlers(
  ctx: Context,
  item: Resource,
  { detail = false, study, share }: { detail?: boolean; study?: Study; share: () => void },
): Handlers {
  const common: Handlers = {
    edit: () => ctx.open(editor(item, { study })),
    link: () => ctx.open({ type: "connect", id: item.id }),
    delete:
      item.id !== simID && (() => ctx.open(editor(item, { study, removing: detail ? "leave" : "stay" }))),
  };
  const addNote = () => ctx.open({ type: "record", entry: card(idFor("card"), "note"), link: item.id });
  if (item.kind === "lab") return folderHandlers(ctx, item);

  const pin = () => void togglePin(ctx, item);
  const move = () => item.kind !== "project" && item.kind !== "course" && ctx.open({ type: "move", item });
  const pinnable: Handlers = { ...common, ...(item.pin ? { unpin: pin } : { pin }) };
  switch (item.kind) {
    case "project":
      return {
        ...pinnable,
        ...focusHandlers(ctx, item.id),
        share,
        task: !item.archived && (() => ctx.addTask(item.id)),
        note: addNote,
        lab: () => ctx.open({ type: "labNode", entry: newTopic(looseLab), link: item.id }),
      };
    case "course":
      return { ...pinnable, ...focusHandlers(ctx, item.id) };
    case "topic":
      return {
        ...pinnable,
        ...focusHandlers(ctx, item.id),
        share,
        note: addNote,
        // The lab for older records is virtual and cannot be moved.
        move: !!item.created && move,
      };
    case "card":
      return {
        ...pinnable,
        ...(item.type === "goal" ? focusHandlers(ctx, item.id) : {}),
        note: item.type !== "note" && addNote,
        move: parent(item.type) === "knowledge" && move,
      };
  }
}
