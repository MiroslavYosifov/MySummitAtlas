"use client";

import { useState, type ReactNode } from "react";
import {
  AlignJustify,
  Calendar,
  Check,
  ChevronRight,
  Folder,
  FolderPlus,
  Inbox,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { Context } from "../core/context";
import { addedBetween, byCreation } from "../core/dates";
import {
  defaultFolder,
  folderOf,
  foldersIn,
  newFolder,
  type Filed,
  type FolderSection,
} from "../core/folders";
import { t } from "../i18n";
import { availableTags, hasTags } from "../knowledge/tags";
import { Empty } from "../ui/Empty";
import { Menu } from "../ui/Menu";
import { byName } from "./Folders";
import type { Handlers } from "./handlers";
import { ResourceActionMenu } from "./ResourceActions";

const page = 36;
const orders = { "": "", newest: "Най-нови първо", oldest: "Най-стари първо", name: "По име" };
type Order = keyof typeof orders;

const addedOn = (item: Filed) => (item.kind === "topic" ? item.created || undefined : item.createdAt);

/** A choice in the "View" menu. */
export function ViewChoice({
  on,
  choose,
  disabled,
  children,
}: {
  on: boolean;
  choose: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button type="button" aria-pressed={on} disabled={disabled} onClick={choose}>
      {children}
      {on && <Check size={16} aria-hidden="true" />}
    </button>
  );
}

/**
 * The page of a section whose records can be kept in folders.
 * It shows everything, the list of folders, or one folder.
 */
export function Collection<T extends Filed>({
  ctx,
  section,
  items,
  folder,
  byFolder = false,
  title,
  allLabel,
  defaultOrder,
  create,
  paths,
  text,
  actions,
  tabs,
  view,
  customView = false,
  empty,
  children,
}: {
  ctx: Context;
  section: FolderSection;
  /** Every record of the section, in its default order. */
  items: T[];
  folder?: { id: string; name: string };
  byFolder?: boolean;
  title: string;
  allLabel: string;
  defaultOrder: string;
  create: { label: string; run: (folder?: string) => void };
  paths: { all: string; folders: string; folder: (id: string) => string };
  /** What the filter searches in. */
  text: (item: T) => string;
  /** What can be done with a folder, in its row and on its page. */
  actions: (id: string) => Handlers | undefined;
  /** The types of records in the section. */
  tabs?: { name: string; count: number; current: boolean; open: () => void }[];
  /** More choices in the "View" menu, and whether any of them is changed. */
  view?: (close: () => void) => ReactNode;
  customView?: boolean;
  empty: string;
  children: (items: T[]) => ReactNode;
}) {
  const [q, query] = useState("");
  const [chosen, choose] = useState<string[]>([]);
  const [expanded, expand] = useState(false);
  const [order, setOrder] = useState<Order>("");
  const [datesOpen, toggleDates] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [undated, setUndated] = useState(false);
  const [max, show] = useState(page);

  const holder = new Map(items.map((item) => [item.id, folderOf(ctx, item) || defaultFolder.id]));
  // The filters, tabs and tags are only for the list of everything.
  const all = !folder && !byFolder;
  const scope = all ? items : items.filter((item) => holder.get(item.id) === folder?.id);
  const matches = (value: string) => value.toLowerCase().includes(q.trim().toLowerCase());
  const sorted = (list: T[]) =>
    !order
      ? list
      : order === "name"
        ? [...list].sort(byName)
        : [...list].sort((a, b) => byCreation(order)({ createdAt: addedOn(a) }, { createdAt: addedOn(b) }));

  const options = availableTags(scope);
  const tags = chosen.filter((tag) => options.includes(tag));
  const visibleTags = expanded ? options : options.filter((tag, i) => i < 10 || tags.includes(tag));
  const dateFilter = !!(from || to || undated);
  const list = !all
    ? scope
    : sorted(
        scope.filter(
          (item) =>
            hasTags(item, tags) &&
            (undated ? !addedOn(item) : addedBetween(addedOn(item), from, to)) &&
            matches(text(item)),
        ),
      );
  const filtering = all && !!(q || tags.length || dateFilter);
  function clearDates() {
    setFrom("");
    setTo("");
    setUndated(false);
  }
  function clear() {
    clearDates();
    query("");
    choose([]);
  }

  const count = (id: string) => items.filter((item) => holder.get(item.id) === id).length;
  const made = [...foldersIn(ctx, section)].sort(byName);
  const folders = [defaultFolder, ...made];
  const addRecord = () => create.run(folder?.id === defaultFolder.id ? undefined : folder?.id);

  const addFolder = () => {
    const entry = newFolder(section);
    ctx.open({ type: "folder", entry });
  };
  const grid = (
    <>
      {list.length > 0 && children(list.slice(0, max))}
      {max < list.length && (
        <button type="button" className="s-btn collection-more" onClick={() => show(max + page)}>
          {t("Още записи ·")} {list.length - max}
        </button>
      )}
    </>
  );
  const own = folder && actions(folder.id);
  return (
    <>
      <div className="s-head x-head collection-head">
        <h1>{title}</h1>
        <button type="button" className="collection-tool collection-add-folder" onClick={addFolder}>
          {t("Нова папка")}
        </button>
        <button type="button" className="s-btn accent" data-tutorial-id="record-create" onClick={addRecord}>
          {create.label}
        </button>
      </div>
      <div className="collection-bar" data-folders={!all}>
        <div className="collection-switch" role="group" aria-label={t("Изглед")}>
          <button type="button" aria-pressed={all} onClick={() => ctx.go(section, paths.all, true)}>
            <AlignJustify size={16} aria-hidden="true" />
            {allLabel}
          </button>
          <button type="button" aria-pressed={!all} onClick={() => ctx.go(section, paths.folders, true)}>
            <Folder size={16} aria-hidden="true" />
            {t("По папки")}
          </button>
        </div>
        {all && (
          <div className="collection-tools">
            <label className="collection-filter" title={t("Филтрирай записи")}>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label={t("Филтрирай записи")}
                value={q}
                placeholder={t("Филтър")}
                onChange={(e) => query(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="collection-tool"
              aria-expanded={datesOpen}
              data-active={dateFilter}
              title={t("Дата на добавяне")}
              onClick={() => toggleDates(!datesOpen)}
            >
              <Calendar size={16} aria-hidden="true" />
              {t("Дата")}
            </button>
            <Menu
              label={t("Изглед")}
              className="collection-tool"
              button={
                <span className="collection-tool-label" data-active={!!order || customView}>
                  {t("Изглед")}
                </span>
              }
            >
              {(close) => (
                <div className="collection-view">
                  <b>{t("Подреждане")}</b>
                  {(Object.keys(orders) as Order[]).map((key) => (
                    <ViewChoice
                      key={key}
                      on={order === key}
                      choose={() => {
                        close();
                        setOrder(key);
                      }}
                    >
                      {t(orders[key] || defaultOrder)}
                    </ViewChoice>
                  ))}
                  {view?.(close)}
                </div>
              )}
            </Menu>
          </div>
        )}
      </div>
      {folder && (
        <nav className="lb-trail" aria-label={t("Път до папката")}>
          <button type="button" onClick={() => ctx.go(section, paths.folders)}>
            {title}
          </button>
          <span>
            <ChevronRight size={14} aria-hidden="true" />
            <b aria-current="page">{folder.name}</b>
          </span>
        </nav>
      )}
      {folder && (
        <div className="folder-head">
          <h2>{folder.name}</h2>
          {own?.edit && (
            <button type="button" className="collection-tool folder-action" onClick={own.edit}>
              <Pencil size={16} aria-hidden="true" />
              <span>{t("Преименувай")}</span>
            </button>
          )}
          {own?.delete && (
            <button
              type="button"
              className="collection-tool folder-action folder-delete"
              onClick={own.delete}
            >
              <Trash2 size={16} aria-hidden="true" />
              <span>{t("Изтрий папката")}</span>
            </button>
          )}
        </div>
      )}
      {all && datesOpen && (
        <div className="library-dates" role="group" aria-label={t("Дата на добавяне")}>
          <b>{t("Дата на добавяне")}</b>
          <label>
            {t("От")}
            <input
              type="date"
              disabled={undated}
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            {t("До")}
            <input
              type="date"
              disabled={undated}
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={undated}
              onChange={(e) => {
                setUndated(e.target.checked);
                setFrom("");
                setTo("");
              }}
            />
            {t("Без дата")}
          </label>
          {dateFilter && (
            <button type="button" className="s-link" onClick={clearDates}>
              {t("Изчисти")}
            </button>
          )}
          {from && to && from > to && <span role="alert">{t("Началната дата е след крайната.")}</span>}
        </div>
      )}
      {all && tabs && (
        <div className="collection-tabs" role="group" aria-label={t("Вид запис")}>
          {tabs.map((tab) => (
            <button type="button" key={tab.name} aria-pressed={tab.current} onClick={tab.open}>
              {tab.name} <small>{tab.count}</small>
            </button>
          ))}
        </div>
      )}
      {all && (options.length > 0 || tags.length > 0) && (
        <div className="collection-tags" role="group" aria-label={t("Етикети")}>
          {[...new Set([...visibleTags, ...tags])].map((tag) => {
            const on = tags.includes(tag);
            return (
              <button
                type="button"
                key={tag}
                aria-pressed={on}
                onClick={() => choose(on ? tags.filter((x) => x !== tag) : [...tags, tag])}
              >
                {tag}
                {on && <X size={13} aria-hidden="true" />}
              </button>
            );
          })}
          {(expanded || visibleTags.length < options.length) && (
            <button
              type="button"
              className="s-link"
              aria-expanded={expanded}
              onClick={() => expand(!expanded)}
            >
              {expanded ? t("По-малко") : "+" + (options.length - visibleTags.length)}
            </button>
          )}
        </div>
      )}
      {byFolder ? (
        <>
          <div className="folder-rows">
            {folders.map((f) => {
              const handlers = actions(f.id);
              return (
                <div key={f.id}>
                  <button type="button" title={f.name} onClick={() => ctx.go(section, paths.folder(f.id))}>
                    {f.id === defaultFolder.id ? (
                      <Inbox size={18} aria-hidden="true" />
                    ) : (
                      <Folder size={18} aria-hidden="true" />
                    )}
                    <span>{f.name}</span>
                    <small>{count(f.id)}</small>
                  </button>
                  {handlers && (
                    <ResourceActionMenu
                      ctx={ctx}
                      name={f.name}
                      handlers={handlers}
                      labels={{ edit: "Преименувай", delete: "Изтрий папката" }}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {!made.length && (
            <p className="x-muted folder-hint">
              {t("Добавеното през учебна пътека влиза автоматично в папка с нейното име.")}
            </p>
          )}
          <button type="button" className="s-link folder-add-mobile" onClick={addFolder}>
            <FolderPlus size={17} aria-hidden="true" />
            {t("Нова папка")}
          </button>
        </>
      ) : (
        <>
          {grid}
          {!list.length && (
            <Empty
              label={filtering ? t("Изчисти филтъра") : create.label}
              action={() => (filtering ? clear() : addRecord())}
            >
              {t(filtering ? "Няма резултати за това търсене." : folder ? "Папката е празна." : empty)}
            </Empty>
          )}
        </>
      )}
    </>
  );
}
