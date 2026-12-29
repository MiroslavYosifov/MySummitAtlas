"use client";

import { useState, type ReactNode } from "react";
import { CalendarDays, Check, ChevronRight, Folder, FolderPlus, Plus, Rows3, Search, X } from "lucide-react";
import type { Context } from "../core/context";
import { addedBetween, byCreation } from "../core/dates";
import { folderOf, foldersIn, newFolder, type Filed, type FolderSection } from "../core/folders";
import { linkedRecords } from "../core/linkedRecords";
import { t } from "../i18n";
import { availableTags, hasTags } from "../knowledge/tags";
import { Empty } from "../ui/Empty";
import { Menu } from "../ui/Menu";
import { byName } from "./Folders";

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

function CountTabs({
  value,
  tabs,
  change,
}: {
  value: string;
  tabs: [id: string, label: string, count: number][];
  change: (id: string) => void;
}) {
  return (
    <div className="collection-tabs" role="group" aria-label={t("Покажи")}>
      {tabs.map(([id, label, count]) => (
        <button type="button" key={id} aria-pressed={id === value} onClick={() => change(id)}>
          {t(label)} <small>{count}</small>
        </button>
      ))}
    </div>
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
  before,
  about,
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
  /** The menu of the open folder. */
  actions?: ReactNode;
  before?: ReactNode;
  about?: ReactNode;
  /** More choices in the "View" menu, and whether any of them is changed. */
  view?: (close: () => void) => ReactNode;
  customView?: boolean;
  empty: string;
  children: (items: T[]) => ReactNode;
}) {
  const [q, query] = useState("");
  const [tab, setTab] = useState("");
  const [tags, choose] = useState<string[]>([]);
  const [expanded, expand] = useState(false);
  const [order, setOrder] = useState<Order>("");
  const [datesOpen, toggleDates] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [undated, setUndated] = useState(false);
  const [max, show] = useState(page);

  const holder = new Map(items.map((item) => [item.id, folderOf(ctx, item)]));
  const scope = folder ? items.filter((item) => holder.get(item.id) === folder.id) : items;
  const matches = (value: string) => value.toLowerCase().includes(q.trim().toLowerCase());
  const sorted = (list: T[]) =>
    !order
      ? list
      : order === "name"
        ? [...list].sort(byName)
        : [...list].sort((a, b) => byCreation(order)({ createdAt: addedOn(a) }, { createdAt: addedOn(b) }));

  const linked = linkedRecords(ctx);
  const pinned = scope.filter((item) => item.pin).length;
  const connected = scope.filter((item) => linked.has(item.id)).length;
  // The last pinned record can be unpinned while its tab is open.
  const current = tab === "pinned" && !pinned ? "" : tab;
  const options = availableTags(scope);
  const visibleTags = expanded ? options : options.filter((tag, i) => i < 10 || tags.includes(tag));
  const dateFilter = !!(from || to || undated);
  const shown = sorted(
    scope.filter(
      (item) =>
        (!current ||
          (current === "pinned" ? !!item.pin : linked.has(item.id) === (current === "linked"))) &&
        hasTags(item, tags) &&
        (undated ? !addedOn(item) : addedBetween(addedOn(item), from, to)) &&
        matches(text(item)),
    ),
  );
  const filtering = !!(q || current || tags.length || dateFilter);
  function clearDates() {
    setFrom("");
    setTo("");
    setUndated(false);
  }
  function clear() {
    clearDates();
    query("");
    setTab("");
    choose([]);
  }

  // A folder with records of other types only does not belong to the open type.
  const used = new Set((section === "labs" ? ctx.labs.topics : ctx.cards).map((item) => folderOf(ctx, item)));
  const folders = foldersIn(ctx, section)
    .map((f) => ({ ...f, items: items.filter((item) => holder.get(item.id) === f.id) }))
    .filter((f) => f.items.length || !used.has(f.id));
  const shownFolders = folders
    .filter((f) => !q.trim() || matches(f.name) || f.items.some((item) => matches(text(item))))
    .sort(
      order === "newest" || order === "oldest"
        ? (a, b) => (order === "newest" ? b.created - a.created : a.created - b.created)
        : byName,
    );
  const loose = sorted(items.filter((item) => !holder.get(item.id) && matches(text(item))));

  const addFolder = () => {
    const entry = newFolder(section);
    ctx.open(entry.kind === "lab" ? { type: "labNode", entry } : { type: "folder", entry });
  };
  const list = byFolder ? loose : shown;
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
  return (
    <>
      {folder ? (
        <nav className="lb-trail" aria-label={t("Път до папката")}>
          <button type="button" onClick={() => ctx.go(section, paths.folders)}>
            {title}
          </button>
          <span>
            <ChevronRight size={14} aria-hidden="true" />
            <b aria-current="page">{folder.name}</b>
          </span>
        </nav>
      ) : (
        before
      )}
      <div className="s-head x-head collection-head">
        <h1>{folder?.name ?? title}</h1>
        {!folder && (
          <button type="button" className="collection-tool collection-add-folder" onClick={addFolder}>
            <FolderPlus size={17} aria-hidden="true" />
            {t("Нова папка")}
          </button>
        )}
        <button type="button" className="s-btn accent" onClick={() => create.run(folder?.id)}>
          <Plus size={16} aria-hidden="true" />
          {create.label}
        </button>
        {folder && actions}
      </div>
      {folder && about}
      <div className="collection-bar">
        {!folder && (
          <div className="collection-switch" role="group" aria-label={t("Изглед")}>
            <button type="button" aria-pressed={!byFolder} onClick={() => ctx.go(section, paths.all, true)}>
              <Rows3 size={16} aria-hidden="true" />
              {allLabel}
            </button>
            <button type="button" aria-pressed={byFolder} onClick={() => ctx.go(section, paths.folders, true)}>
              <Folder size={16} aria-hidden="true" />
              {t("По папки")}
            </button>
          </div>
        )}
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
          {!byFolder && (
            <button
              type="button"
              className="collection-tool"
              aria-expanded={datesOpen}
              data-active={dateFilter}
              title={t("Дата на добавяне")}
              onClick={() => toggleDates(!datesOpen)}
            >
              <CalendarDays size={16} aria-hidden="true" />
              {t("Дата")}
            </button>
          )}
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
      </div>
      {!byFolder && datesOpen && (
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
      {!byFolder && scope.length > 0 && (
        <CountTabs
          value={current}
          change={setTab}
          tabs={[
            ["", "Всички", scope.length],
            ...(pinned ? [["pinned", "Закачени", pinned] as [string, string, number]] : []),
            ["linked", "Свързани", connected],
            ["free", "Без връзка", scope.length - connected],
          ]}
        />
      )}
      {!byFolder && (options.length > 0 || tags.length > 0) && (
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
            <button type="button" className="s-link" aria-expanded={expanded} onClick={() => expand(!expanded)}>
              {expanded ? t("По-малко") : "+" + (options.length - visibleTags.length)}
            </button>
          )}
        </div>
      )}
      {byFolder ? (
        <>
          {shownFolders.length > 0 && (
            <div className="folder-rows">
              {shownFolders.map((f) => (
                <button type="button" key={f.id} title={f.name} onClick={() => ctx.go(section, paths.folder(f.id))}>
                  <Folder size={18} aria-hidden="true" />
                  <span>{f.name}</span>
                  <small>{f.items.length}</small>
                </button>
              ))}
            </div>
          )}
          {!folders.length && !q && (
            <p className="x-muted folder-hint">
              {t("Още няма папки. Добавеното през учебна тема влиза автоматично в папка с нейното име.")}
            </p>
          )}
          <button type="button" className="s-link folder-add-mobile" onClick={addFolder}>
            <FolderPlus size={17} aria-hidden="true" />
            {t("Нова папка")}
          </button>
          {loose.length > 0 && (
            <h2 className="folder-loose">
              {t("Извън папки")} <small>{loose.length}</small>
            </h2>
          )}
          {grid}
          {!!q && !shownFolders.length && !loose.length && (
            <Empty label={t("Изчисти филтъра")} action={() => query("")}>
              {t("Няма резултати за това търсене.")}
            </Empty>
          )}
        </>
      ) : (
        <>
          {grid}
          {!shown.length && (
            <Empty
              label={filtering ? t("Изчисти филтъра") : create.label}
              action={() => (filtering ? clear() : create.run(folder?.id))}
            >
              {t(filtering ? "Няма резултати за това търсене." : folder ? "Папката е празна." : empty)}
            </Empty>
          )}
        </>
      )}
    </>
  );
}
