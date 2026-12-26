"use client";

import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { type Project, idFor } from "@/domain/workspace/model";
import { type ProjectRecordKind, projectRecords } from "@/domain/workspace/projectRecords";
import { CardView } from "../knowledge/CardView";
import { t as uiText } from "@/i18n";
import { labels, card } from "@/domain/workspace/catalog";
import { OrderButton } from "../shared/ordering";
import { CardTile } from "../knowledge/CardTile";
import { Empty } from "../shared/Empty";
import type { Context } from "../workspace/context";

type Ctx = { ctx: Context };

export function ProjectRecords({ ctx, project, type, target }: Ctx & { project: Project; type: ProjectRecordKind; target?: string }) {
  const [query, search] = useState("");
  const list = projectRecords(ctx.cards, project, ctx.projects, ctx.graph, type);
  const selected = list.find((c) => c.id === target);
  if (selected) return <CardView key={selected.id} ctx={ctx} c={selected}/>;
  const result = list.filter((c) => (c.name + " " + c.details + " " + c.extra).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <section className="ep-records">
    <div className="ep-heading">
      <h2>{uiText(labels[type][0])}</h2>
      <button className="s-btn accent" onClick={() => ctx.open({ type: "record", entry: { ...card(idFor("card"), type), projectId: project.id } })}><Plus size={16}/> {uiText(labels[type][2])}</button>
    </div>
    {!!list.length && <div className="x-tools"><div className="s-inline-search"><Search size={16}/><input aria-label={uiText("Филтрирай записи на проекта")} value={query} placeholder={uiText("Филтрирай…")} onChange={(e) => search(e.target.value)}/></div>
      {list.length > 1 && <OrderButton ctx={ctx} list={list} scope="cards" title={uiText(labels[type][0])}/>}</div>}
    <div className="x-grid">{result.map((c) => <CardTile key={c.id} ctx={ctx} item={c}/>)}</div>
    {!result.length && <Empty>{list.length ? uiText("Няма съвпадения.") : uiText("Все още няма записи в този проект.")}</Empty>}
  </section>;
}
