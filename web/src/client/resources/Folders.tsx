"use client";

import { useState } from "react";
import { Check, Folder as FolderIcon, FolderPlus, Inbox } from "lucide-react";
import type { Lab, Topic } from "@/shared/labs/labTree";
import type { Folder } from "@/shared/workspace/catalog";
import { useDraft } from "../recovery/useDraft";
import type { Context } from "../core/context";
import {
  defaultFolder,
  folderOf,
  foldersIn,
  newFolder,
  putInFolder,
  sameName,
  sectionOf,
  studyFolder,
  type Filed,
  type FolderSection,
} from "../core/folders";
import { Form } from "../core/RecordForm";
import { t } from "../i18n";
import { Dialog } from "../ui/Dialog";
import { Label } from "../ui/fields";
import { Notice } from "../ui/Notice";
import type { Panel } from "./ResourceEditor";

export const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, "bg", { numeric: true });

const folderProblem = (ctx: Context, section: FolderSection, name: string, id?: string) =>
  !name.trim()
    ? "Въведи име на папката."
    : [defaultFolder, ...foldersIn(ctx, section)].some((f) => f.id !== id && sameName(f.name, name))
      ? "Вече има папка с това име."
      : "";

/** Where a new record of a learning path goes unless another folder is chosen. */
const ownFolder = (ctx: Context, item: Filed) =>
  item.lessonRef ? studyFolder(ctx, sectionOf(item), item.lessonRef) : undefined;

/** Chooses a folder while a record is added or edited. */
export function FolderField({
  ctx,
  item,
  isNew,
  change,
}: {
  ctx: Context;
  item: Filed;
  isNew: boolean;
  change: (item: Filed) => void;
}) {
  const section = sectionOf(item);
  const own = isNew ? ownFolder(ctx, item) : undefined;
  return (
    <Label title={t("Папка")}>
      <select value={folderOf(ctx, item)} onChange={(e) => change(putInFolder(item, e.target.value))}>
        <option value="">{own ? t("Папка на пътеката") + " · " + own.name : defaultFolder.name}</option>
        {[...foldersIn(ctx, section)].sort(byName).map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
    </Label>
  );
}

export function folderPanel(props: Parameters<typeof FolderField>[0]): Panel {
  const { ctx, item, isNew } = props;
  const id = folderOf(ctx, item);
  const folder =
    foldersIn(ctx, sectionOf(item)).find((f) => f.id === id) ?? (isNew ? ownFolder(ctx, item) : undefined);
  return {
    id: "folder",
    icon: <FolderIcon size={15} />,
    label: folder?.name ?? defaultFolder.name,
    title: t("Папка"),
    active: !!folder,
    body: <FolderField {...props} />,
  };
}

/** Moves a record to another folder. Its links do not change. */
export function MoveDialog({ ctx, item }: { ctx: Context; item: Filed }) {
  const { api } = ctx;
  const section = sectionOf(item);
  const current = folderOf(ctx, item);
  const folders = [...foldersIn(ctx, section)].sort(byName);
  const [name, setName] = useState("");
  const [adding, add] = useState(!folders.length);
  const [issue, warn] = useState("");
  const close = () => ctx.open(null);

  async function move(id: string, folder: string) {
    if (item.kind === "topic") {
      const peers = id ? ctx.labs.children(id) : ctx.labs.topics.filter((topic) => !folderOf(ctx, topic));
      if (peers.some((topic) => topic.id !== item.id && sameName(topic.name, item.name)))
        return warn(t("В тази папка вече има лаб с това име."));
    }
    const message = t("Преместено в папка") + " „" + folder + "“";
    if (await api.store(putInFolder(item, id), message)) close();
  }
  async function create() {
    const problem = folderProblem(ctx, section, name);
    if (problem) return warn(t(problem));
    const folder = newFolder(section, name.trim());
    if (await api.store(folder, "")) await move(folder.id, folder.name);
  }
  const row = (id: string, title: string) => (
      <button
        type="button"
        key={id}
        aria-pressed={id === current}
        disabled={api.saving || id === current}
        onClick={() => void move(id, title)}
      >
        {id ? <FolderIcon size={18} aria-hidden="true" /> : <Inbox size={18} aria-hidden="true" />}
        <span>{title}</span>
        {id === current && <Check size={17} aria-hidden="true" />}
      </button>
  );
  return (
    <Dialog title={t("Премести в папка")} close={close} compact>
      <div className="s-fields folder-move">
        <p className="x-muted">{item.name}</p>
        <div className="folder-choices">
          {row("", defaultFolder.name)}
          {folders.map((f) => row(f.id, f.name))}
        </div>
        {adding ? (
          <form
            className="folder-new"
            onSubmit={(e) => {
              e.preventDefault();
              if (!api.saving) void create();
            }}
          >
            <input
              autoFocus
              maxLength={120}
              aria-label={t("Име на папката")}
              placeholder={t("Име на папката")}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                warn("");
              }}
            />
            <button className="s-btn accent" disabled={api.saving || !name.trim()}>
              {t("Създай и премести")}
            </button>
          </form>
        ) : (
          <button type="button" className="s-link" onClick={() => add(true)}>
            <FolderPlus size={17} aria-hidden="true" />
            {t("Нова папка")}
          </button>
        )}
        {issue && (
          <div className="s-error" role="alert">
            {issue}
          </div>
        )}
        <Notice inline api={api} />
      </div>
    </Dialog>
  );
}

/** Adds, renames or deletes a folder of the knowledge base or labs. */
export function FolderEditor({
  ctx,
  entry,
  removing = false,
  pendingTopic,
  link,
}: {
  ctx: Context;
  entry: Folder | Lab;
  removing?: boolean;
  pendingTopic?: Topic;
  link?: string;
}) {
  const { api } = ctx;
  const section = entry.kind === "lab" ? "labs" : "knowledge";
  const existing = foldersIn(ctx, section).some((f) => f.id === entry.id);
  const [name, setName] = useState(entry.name);
  const [issue, warn] = useState("");
  const labs = section === "labs" ? ctx.labs.children(entry.id) : [];
  const count = section === "labs" ? labs.length : ctx.cards.filter((c) => c.folder === entry.id).length;
  const backup = useDraft(existing ? entry.id : section === "labs" ? "new-lab" : "new-folder", entry, { ...entry, name }, (d) => setName(d.name));
  async function save() {
    const problem = folderProblem(ctx, section, name, entry.id);
    if (problem) return warn(t(problem));
    if (!(await api.store({ ...entry, name: name.trim() }, t(existing ? "Промените са запазени" : "Папката е създадена"))))
      return;
    backup.clear();
    if (existing) ctx.open(null);
    else if (pendingTopic) ctx.open({ type: "labNode", entry: { ...pendingTopic, labId: entry.id }, link });
    else ctx.go(section, section === "labs" ? entry.id : "all~" + entry.id);
  }
  async function remove() {
    // Labs keep the ID of their folder, so they leave it before it is deleted.
    for (const lab of labs) if (!(await api.store(putInFolder(lab, ""), ""))) return;
    if (!(await api.remove(entry.id))) return;
    backup.clear();
    ctx.go(section, section === "labs" ? "folders" : "all~folders");
  }
  return (
    <Form
      icon={FolderIcon}
      ctx={ctx}
      title={t(existing ? "Редактирай папка" : "Нова папка")}
      existing={existing}
      dirty={name !== entry.name}
      save={save}
      remove={remove}
      confirmRemove={removing}
      discard={backup.clear}
      info={
        t("Да изтрия ли „") +
        entry.name +
        "“?" +
        (count ? " " + t("Записите в нея ще се преместят в папка „Default“.") + " (" + count + ")" : "")
      }
    >
      {backup.bar}
      <Label title={t("Име на папката")}>
        <input
          data-start
          required
          maxLength={120}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            warn("");
          }}
        />
      </Label>
      {issue && (
        <div className="s-error" role="alert">
          {issue}
        </div>
      )}
    </Form>
  );
}
