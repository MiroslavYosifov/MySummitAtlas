"use client";

import { LinkFilter, linkMatches } from "../core/LinkFilter";
import { useState } from "react";
import { CalendarDays, Plus, Search, Tags, X } from "lucide-react";
import { addedBetween, byCreation } from "../core/dates";
import { DateOrder } from "../ui/DateOrder";
import { LibrarySizeMenu } from "../knowledge/LibrarySize";
import { availableTags, hasTags } from "../knowledge/tags";
import { defaultLibrarySize } from "@/shared/workspace/model";
import { groups, type Kind, labels } from "@/shared/workspace/catalog";
import { LabLibrary } from "../labs/LabLibrary";
import { CardTile } from "../knowledge/CardTile";
import { CardView } from "../knowledge/CardView";
import { projectRecordOwner, projectRecordPath } from "@/shared/domain/recordLinks";
import { Projects } from "../projects/Projects";
import { Title } from "../ui/Title";
import { t as uiText } from "../i18n";
import { effectiveGraph } from "../core/relations";
import { add, targets } from "../core/navigation";
import { Menu } from "../ui/Menu";
import { cardIcons } from "../ui/icons";
import { pageNames } from "../core/pages";
import { OrderButton } from "../core/ordering";
import { Empty } from "../ui/Empty";
import type { Context } from "../core/context";

type Ctx = { ctx: Context };

export function SpaceView({ ctx, page, detail }: Ctx & { page: keyof typeof groups; detail: string }) {
  const [mode, setMode] = useState("");
  const [datesOpen, toggleDates] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [order, setOrder] = useState("");
  const [undated, setUndated] = useState(false);
  const [q, query] = useState(""),
    [tags, choose] = useState<string[]>([]),
    [expanded, expand] = useState(false),
    [max, show] = useState(36);
  const types: readonly Kind[] = groups[page];
  if (page === "labs")
    return (
      <LabLibrary
        detail={detail}
        ctx={ctx}
        renderCard={(c) => <CardView key={c.id} c={c} ctx={ctx} />}
      />
    );
  if (page === "engineering") {
    const old = ctx.cards.find((c) => c.id === detail && (c.type === "decision" || c.type === "doc"));
    if (old && (old.type === "decision" || old.type === "doc")) {
      const p = projectRecordOwner(old, ctx.projects, ctx.graph);
      if (p)
        return (
          <Projects key={p.id} ctx={ctx} project={p} detail={projectRecordPath(p.id, old.type, old.id)} />
        );
    }
    return (
      <>
        <Title
          extra={
            <button className="s-btn accent" onClick={ctx.addProject}>
              <Plus size={16} /> {uiText("Нов проект")}
            </button>
          }
        >
          {uiText("Проекти")}
        </Title>
        <Projects ctx={ctx} />
      </>
    );
  }
  const item = ctx.cards.find((x) => x.id === detail && types.includes(x.type));
  if (item) return <CardView c={item} ctx={ctx} />;
  const tabs: [string, string][] = [
    ["all", uiText("Всички")],
    ...types.map((k): [string, string] => [k, uiText(labels[k][0])]),
  ];
  const personal = page === "personal";
  const current = personal ? "all" : tabs.find(([s]) => s === detail)?.[0] || "all";
  const all = current === "all";
  const filtered = ctx.cards.filter((c) => types.includes(c.type) && (all || current === c.type));
  const matches = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());
  const options = personal ? [] : availableTags(filtered);
  const visibleTags = expanded ? options : options.filter((tag, i) => i < 6 || tags.includes(tag));
  const matchesLink = linkMatches(ctx, page === "knowledge" ? mode : "");
  const cards = filtered.filter(
    (c) =>
      matchesLink(c.id) &&
      hasTags(c, tags) &&
      (undated ? !c.createdAt : addedBetween(c.createdAt, from, to)) &&
      matches(
        c.name +
          " " +
          c.details +
          " " +
          uiText(labels[c.type][1]) +
          " " +
          (c.tags || []).map((tag) => "#" + tag).join(" ") +
          " " +
          (c.type === "exercise" ? "" : c.extra) +
          " " +
          c.steps.map((s) => s.name).join(" "),
      ),
  );
  if (order) cards.sort(byCreation(order));
  const dateFilter = !!(from || to || undated);
  const searching = q || mode || tags.length || dateFilter;
  function clearDates() {
    setFrom("");
    setTo("");
    setUndated(false);
    setOrder("");
  }
  function clearSearch() {
    clearDates();
    query("");
    setMode("");
    choose([]);
  }
  const links = new Map<string, { name: string; run: () => void }>();
  if (!personal) {
    const byId = new Map(targets(ctx).map((target) => [target.id, target]));
    for (const [a, b] of effectiveGraph(ctx).pairs) {
      const first = byId.get(a),
        second = byId.get(b);
      if (first && second) {
        if (!links.has(a)) links.set(a, second);
        if (!links.has(b)) links.set(b, first);
      }
    }
  }
  const specific = types.find((t) => t === current);
  return (
    <>
      <Title
        extra={
          <>
            {personal && cards.length > 1 && (
              <OrderButton ctx={ctx} list={cards} scope="cards" title={uiText(pageNames[page])} />
            )}
            {page === "knowledge" ? (
              <button className="s-btn accent" onClick={() => add(ctx, specific || "note")}>
                <Plus size={16} />
                {uiText(specific ? labels[specific][2] : "Нов запис")}
              </button>
            ) : (
              <Menu
                label={uiText("Добави запис")}
                className="s-btn accent"
                button={
                  <>
                    <Plus size={16} />
                    {uiText("Нов запис")}
                  </>
                }
              >
                {(close) => (
                  <>
                    {types.map((k) => {
                      const Icon = cardIcons[k];
                      return (
                        <button
                          key={k}
                          onClick={() => {
                            close();
                            add(ctx, k);
                          }}
                        >
                          <Icon />
                          {uiText(labels[k][1])}
                        </button>
                      );
                    })}
                  </>
                )}
              </Menu>
            )}
          </>
        }
      >
        {uiText(pageNames[page])}
      </Title>
      {!personal && (
        <>
          <div className="library-bar">
            <div className="library-tabs">
              {tabs.map(([k, label]) => (
                <button key={k} aria-pressed={k === current} onClick={() => ctx.go(page, k)}>
                  {label}{" "}
                  {ctx.cards.filter((c) => types.includes(c.type) && (k === "all" || k === c.type)).length}
                </button>
              ))}
            </div>
            <div className="x-tools library-tools">
              <b>{specific ? uiText(labels[specific][0]) : uiText("Библиотека")}</b>
              {filtered.length > 1 && !order && (
                <OrderButton
                  ctx={ctx}
                  list={filtered}
                  scope="cards"
                  title={specific ? uiText(labels[specific][0]) : uiText(pageNames[page])}
                />
              )}
              <LinkFilter value={mode} set={setMode} />
              <button
                type="button"
                className="s-btn library-date-button"
                aria-expanded={datesOpen}
                aria-label={uiText("Дата на добавяне")}
                title={uiText("Дата на добавяне")}
                data-active={dateFilter || !!order}
                onClick={() => toggleDates(!datesOpen)}
              >
                <CalendarDays size={18} aria-hidden="true" />
              </button>
              <LibrarySizeMenu ctx={ctx} />
              <label className="s-inline-search" title={uiText("Филтрирай записи")}>
                <Search size={17} aria-hidden="true" />
                <input
                  type="search"
                  aria-label={uiText("Филтрирай записи")}
                  value={q}
                  placeholder={uiText("Филтрирай…")}
                  onChange={(e) => query(e.target.value)}
                />
              </label>
            </div>
          </div>
          {datesOpen && (
            <div className="library-dates" role="group" aria-label={uiText("Дата на добавяне")}>
              <b>{uiText("Дата на добавяне")}</b>
              <label>
                {uiText("От")}
                <input
                  type="date"
                  disabled={undated}
                  value={from}
                  max={to || undefined}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </label>
              <label>
                {uiText("До")}
                <input
                  type="date"
                  disabled={undated}
                  value={to}
                  min={from || undefined}
                  onChange={(e) => setTo(e.target.value)}
                />
              </label>
              <DateOrder value={order} change={setOrder} />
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
                {uiText("Без дата")}
              </label>
              {(dateFilter || order) && (
                <button className="s-link" onClick={clearDates}>
                  {uiText("Изчисти")}
                </button>
              )}
              {from && to && from > to && (
                <span role="alert">{uiText("Началната дата е след крайната.")}</span>
              )}
            </div>
          )}
          {(options.length > 0 || tags.length > 0) && (
            <div className="tag-options library-tags" role="group" aria-label={uiText("Етикети")}>
              <Tags size={16} aria-hidden="true" />
              {visibleTags.map((t) => (
                <button
                  key={t}
                  className="tag-chip"
                  aria-pressed={tags.includes(t)}
                  onClick={() => choose(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}
                >
                  #{t}
                  {tags.includes(t) && <X size={13} />}
                </button>
              ))}
              {(expanded || visibleTags.length < options.length) && (
                <button className="s-link" aria-expanded={expanded} onClick={() => expand(!expanded)}>
                  {expanded ? uiText("По-малко") : "+" + (options.length - visibleTags.length)}
                </button>
              )}
              {tags.length > 0 && (
                <button className="s-link" onClick={() => choose([])}>
                  {uiText("Изчисти")}
                </button>
              )}
            </div>
          )}
        </>
      )}
      {cards.length > 0 && (
        <div
          className="x-grid"
          data-library-size={personal ? undefined : (ctx.prefs.librarySize ?? defaultLibrarySize)}
        >
          {cards.slice(0, max).map((c) => (
            <CardTile key={c.id} ctx={ctx} item={c} link={links.get(c.id)} />
          ))}
        </div>
      )}
      {max < cards.length && (
        <button className="s-btn" onClick={() => show(max + 36)}>
          {uiText("Още записи ·")} {cards.length - max}
        </button>
      )}
      {personal && !cards.length && <Empty>{uiText("Все още няма записи тук.")}</Empty>}
      {!personal && !cards.length && (
        <Empty
          label={searching ? uiText("Изчисти филтъра") : uiText(labels[specific || types[0]][2])}
          action={() => (searching ? clearSearch() : add(ctx, specific || types[0]))}
        >
          {searching ? uiText("Няма резултати за това търсене.") : uiText("Все още няма записи тук.")}
        </Empty>
      )}
    </>
  );
}
