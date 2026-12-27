"use client";

import { LinkFilter, linkMatches } from "../ui/LinkFilter";
import { useState } from "react";
import { Plus, CalendarDays, Search } from "lucide-react";
import { groups, type Kind, labels } from "@/shared/workspace/catalog";
import { LabLibrary } from "../labs/LabLibrary";
import { CardTile } from "../knowledge/CardTile";
import { CardView } from "../knowledge/CardView";
import { projectRecordOwner, projectRecordPath } from "../projects/recordLinks";
import { Projects } from "../projects/Projects";
import { Title } from "../ui/Title";
import { t as uiText } from "../i18n";
import { add, visit } from "./navigation";
import { Menu } from "../ui/Menu";
import { cardIcons } from "../ui/icons";
import { pageNames } from "./pages";
import { displayDate } from "./dates";
import { Agenda } from "./Agenda";
import { OrderButton } from "../ui/ordering";
import { Empty } from "../ui/Empty";
import type { Context } from "./context";

type Ctx = { ctx: Context };

export function SpaceView({ ctx, page, detail }: Ctx & { page: keyof typeof groups; detail: string }) {
  const [mode, setMode] = useState("");
  const [q, query] = useState(""),
    [tags, choose] = useState<string[]>([]),
    [cat, category] = useState(""),
    [max, show] = useState(36);
  const types: readonly Kind[] = groups[page];
  if (page === "labs")
    return (
      <LabLibrary
        detail={detail}
        ctx={ctx}
        tile={(c) => <CardTile key={c.id} ctx={ctx} item={c} />}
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
    ...(page === "personal" ? [["agenda", uiText("Всички срокове")] as [string, string]] : []),
  ];
  const current = tabs.find(([s]) => s === detail)?.[0] || tabs[0][0];
  const all = current === "all";
  const filtered = ctx.cards.filter((c) => types.includes(c.type) && (all || current === c.type));
  const matches = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());
  const options = Array.from(new Set(filtered.flatMap((c) => c.tags || [])));
  const matchesLink = linkMatches(ctx, page === "knowledge" ? mode : "");
  const cards = filtered.filter(
    (c) =>
      matchesLink(c.id) &&
      (!cat || c.group === cat || ctx.categories.some((x) => x.id === c.group && x.parent === cat)) &&
      tags.every((t) => c.tags?.includes(t)) &&
      matches(
        c.name +
          " " +
          c.details +
          " " +
          uiText(labels[c.type][1]) +
          " " +
          (c.type === "exercise" ? "" : c.extra) +
          " " +
          c.steps.map((s) => s.name).join(" "),
      ),
  );
  function clearSearch() {
    query("");
    setMode("");
  }
  const specific = types.find((t) => t === current);
  return (
    <>
      <Title
        extra={
          specific ? (
            <button className="s-btn accent" onClick={() => add(ctx, specific)}>
              <Plus size={16} />
              {uiText(labels[specific][2])}
            </button>
          ) : current === "projects" ? (
            <button className="s-btn accent" onClick={ctx.addProject}>
              <Plus size={16} />
              {uiText("Нов проект")}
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
          )
        }
      >
        {uiText(pageNames[page])}
      </Title>
      <div className="x-tabs">
        {tabs.map(([k, label]) => (
          <button key={k} aria-pressed={k === current} onClick={() => ctx.go(page, k)}>
            {label}
          </button>
        ))}
      </div>
      {current === "projects" ? (
        <Projects ctx={ctx} />
      ) : current === "agenda" ? (
        <div className="s-panel x-related">
          <h2>
            <CalendarDays size={18} />
            {uiText("Срокове по дати")}
          </h2>
          <Agenda ctx={ctx} />
        </div>
      ) : (
        <>
          <div className="x-tools">
            <b>
              {specific
                ? uiText(labels[specific][0])
                : page === "personal"
                  ? uiText("Лични планове")
                  : uiText("Библиотека")}
            </b>
            {filtered.length > 1 && (
              <OrderButton
                ctx={ctx}
                list={filtered}
                scope="cards"
                title={specific ? uiText(labels[specific][0]) : uiText(pageNames[page])}
              />
            )}
            {page === "knowledge" && <LinkFilter value={mode} set={setMode} />}
            <div className="s-inline-search">
              <Search size={16} />
              <input
                aria-label={uiText("Филтрирай записи")}
                value={q}
                placeholder={uiText("Филтрирай…")}
                onChange={(e) => query(e.target.value)}
              />
            </div>
          </div>
          {(options.length > 0 || tags.length > 0) && (
            <div className="u-line u-filters">
              {options.map((t) => (
                <button
                  key={t}
                  className={"s-btn " + (tags.includes(t) ? "accent" : "")}
                  onClick={() => choose(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}
                >
                  #{t}
                </button>
              ))}
              {(tags.length > 0 || cat) && (
                <button
                  className="s-link"
                  onClick={() => {
                    choose([]);
                    category("");
                  }}
                >
                  {uiText("Изчисти")}
                </button>
              )}
            </div>
          )}
          {page === "personal" && cards.some((c) => c.date) && (
            <details className="u-timeline">
              <summary>{uiText("Хронология · цели и етапи")}</summary>
              {cards
                .filter((c) => c.date)
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((x) => (
                  <div key={x.id} className="u-row">
                    <button className="s-link" onClick={() => visit(ctx, x)}>
                      {displayDate(x.date)} · {x.name}
                    </button>
                    {x.steps.map((s) => (
                      <small className="u-muted" key={s.id}>
                        {s.done ? "✓ " : "○ "}
                        {s.name}
                      </small>
                    ))}
                  </div>
                ))}
            </details>
          )}
          <div className="x-grid">
            {cards.slice(0, max).map((c) => (
              <CardTile key={c.id} ctx={ctx} item={c} />
            ))}
          </div>
          {max < cards.length && (
            <button className="s-btn" onClick={() => show(max + 36)}>
              {uiText("Още записи ·")} {cards.length - max}
            </button>
          )}
          {!cards.length && (
            <Empty
              label={q || mode ? uiText("Изчисти филтъра") : uiText(labels[specific || types[0]][2])}
              action={() => (q || mode ? clearSearch() : add(ctx, specific || types[0]))}
            >
              {q || mode ? uiText("Няма резултати за това търсене.") : uiText("Все още няма записи тук.")}
            </Empty>
          )}
          {page === "personal" && all && !q && (
            <section className="s-panel x-related">
              <div className="x-line">
                <h2>
                  <CalendarDays size={18} />
                  {uiText("Предстоящи срокове")}
                </h2>
                <button className="s-link" onClick={() => add(ctx, "goal")}>
                  <Plus size={16} />
                  {uiText("Нова цел")}
                </button>
              </div>
              <Agenda ctx={ctx} />
            </section>
          )}
        </>
      )}
    </>
  );
}
