"use client";

import { Link2, Plus, Search, Check } from "lucide-react";
import { useState } from "react";
import { t as uiText } from "../i18n";
import type { Context } from "../workspace/context";
import { targets } from "../workspace/navigation";
import { effectiveGraph, saveLinks } from "../workspace/relations";
import { linked } from "@/shared/workspace/catalog";
import { Empty } from "./Empty";
import { Dialog } from "./Dialog";
import { Notice } from "./Notice";

export function LinkList({
  ctx,
  ids,
  empty = uiText("Няма записи."),
}: {
  ctx: Context;
  ids: string[];
  empty?: string;
}) {
  const data = new Map(targets(ctx).map((t) => [t.id, t]));
  const list = ids.flatMap((id) => data.get(id) || []);
  return list.length ? (
    <div className="x-links">
      {list.map((t) => (
        <button type="button" className="x-ref" key={t.id} onClick={t.run}>
          <span className={"s-symbol " + t.tone}>
            <t.icon />
          </span>
          <span>
            {t.name}
            <small>{t.label}</small>
          </span>
        </button>
      ))}
    </div>
  ) : (
    <p className="x-muted">{empty}</p>
  );
}

export function Connections({ ctx, id, theory = false }: { ctx: Context; id: string; theory?: boolean }) {
  const valid = new Set(targets(ctx).map((x) => x.id));
  const graph = effectiveGraph(ctx);
  const ids = linked(graph, id).filter((other) => valid.has(other));
  const theoryId = id.replace(/^topic-/, "read-");
  const local = theory ? linked(graph, theoryId).filter((other) => valid.has(other)) : [];
  return (
    <section className="s-panel x-related">
      <div className="x-line">
        <h2>
          <Link2 size={19} />
          {uiText(theory ? "Връзки на целия лаб" : "Свързани записи")}
        </h2>
        <button className="s-link" type="button" onClick={() => ctx.open({ type: "connect", id })}>
          <Plus size={16} />
          {ids.length ? uiText("Промени връзките") : uiText("Свържи")}
        </button>
      </div>
      <LinkList
        ctx={ctx}
        ids={ids}
        empty={uiText("Свържи със задача, проект, учебна тема или друг запис.")}
      />
      {theory && (
        <>
          <div className="x-line theory-links">
            <h3>{uiText("Само за теорията")}</h3>
            <button
              type="button"
              className="s-link"
              onClick={() => ctx.open({ type: "connect", id: theoryId })}
            >
              <Plus size={16} />
              {uiText(local.length ? "Промени връзките" : "Свържи")}
            </button>
          </div>
          {!!local.length && <LinkList ctx={ctx} ids={local} />}
        </>
      )}
    </section>
  );
}

export function Choose({
  ctx,
  ids,
  set,
  exclude,
  allowed,
}: {
  ctx: Context;
  ids: string[];
  set: (ids: string[]) => void;
  exclude: string;
  allowed?: Set<string>;
}) {
  const [q, query] = useState("");
  const list = targets(ctx).filter(
    (t) =>
      (!allowed || allowed.has(t.id)) &&
      t.id !== exclude &&
      (t.name + " " + t.label).toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div className="x-pick">
      <div className="s-inline-search">
        <Search size={16} />
        <input
          aria-label={uiText("Филтрирай записите")}
          placeholder={uiText("Търси във всички раздели…")}
          value={q}
          onChange={(e) => query(e.target.value)}
        />
      </div>
      <div>
        {list.map((t) => (
          <button
            className="x-ref"
            type="button"
            key={t.id}
            aria-pressed={ids.includes(t.id)}
            onClick={() => set(ids.includes(t.id) ? ids.filter((i) => i !== t.id) : [...ids, t.id])}
          >
            <span className={"s-symbol " + t.tone}>
              <t.icon />
            </span>
            <span>
              {t.name}
              <small>{t.label}</small>
            </span>
            {ids.includes(t.id) && <Check size={18} />}
          </button>
        ))}
        {!list.length && <Empty>{uiText("Няма съвпадения.")}</Empty>}
      </div>
    </div>
  );
}

export function ConnectDialog({
  ctx,
  id,
  labResources,
}: {
  ctx: Context;
  id: string;
  labResources?: boolean;
}) {
  const allowed = labResources
    ? new Set(ctx.cards.filter((c) => c.type === "note" || c.type === "exercise").map((c) => c.id))
    : undefined;
  const existing = linked(effectiveGraph(ctx), id);
  const list = targets(ctx);
  const [ids, set] = useState(() =>
    existing.filter((k) => (allowed ? allowed.has(k) : list.some((x) => x.id === k))),
  );
  const close = () => ctx.open(null);
  return (
    <Dialog title={uiText(labResources ? "Свържи бележка или упражнение" : "Свържи записи")} close={close}>
      <div className="s-fields">
        <b>{list.find((t) => t.id === id)?.name}</b>
        <Choose ctx={ctx} ids={ids} set={set} exclude={id} allowed={allowed} />
        <Notice inline api={ctx.api} />
      </div>
      <div className="s-modal-actions">
        <span className="x-muted">
          {uiText("Избрани ·")} {ids.length}
        </span>
        <button className="s-btn" onClick={close}>
          {uiText("Отказ")}
        </button>
        <button
          className="s-btn accent"
          disabled={ctx.api.saving}
          onClick={async () => {
            const keep = allowed ? existing.filter((k) => !allowed.has(k)) : [];
            if (await saveLinks(ctx, id, [...keep, ...ids])) close();
          }}
        >
          {uiText("Запази")}
        </button>
      </div>
    </Dialog>
  );
}
