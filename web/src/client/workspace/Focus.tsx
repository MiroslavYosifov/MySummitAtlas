"use client";
import { useState } from "react";
import { Crosshair, X } from "lucide-react";
import type { Context } from "../core/context";
import { choices, selectedFocus, toggleFocus } from "../core/focus";
import { t } from "../i18n";
import { HomeAdd, HomeCard } from "./HomeCard";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";

export function FocusPicker({ ctx, candidate }: { ctx: Context; candidate?: string }) {
  const [query, search] = useState("");
  const items = choices(ctx),
    active = selectedFocus(ctx, items);
  const close = () => ctx.open(null);
  const list = candidate
    ? active
    : items.filter(
        (i) => !active.includes(i) && (i.type + " " + i.name).toLowerCase().includes(query.toLowerCase()),
      );
  return (
    <Dialog title={t(candidate ? "Кой запис да заменя?" : "Сложи на фокус")} close={close}>
      <div className="s-fields">
        {candidate ? (
          <b>{items.find((i) => i.id === candidate)?.name}</b>
        ) : (
          <input
            data-start
            aria-label={t("Търси връзки")}
            placeholder={t("Търси…")}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        )}
        {list.map((i) => (
          <button
            type="button"
            key={i.id}
            disabled={ctx.api.saving}
            className="x-ref"
            onClick={async () => {
              if (await toggleFocus(ctx, candidate ?? i.id, candidate ? i.id : undefined)) close();
            }}
          >
            <span>
              {i.name}
              <small>{i.type}</small>
            </span>
          </button>
        ))}
        {!list.length && <p>{t("Няма съвпадения.")}</p>}
        <Notice api={ctx.api} inline />
      </div>
    </Dialog>
  );
}
export function Focus({ ctx, active }: { ctx: Context; active: ReturnType<typeof selectedFocus> }) {
  return (
    <HomeCard icon={Crosshair} title={t("На фокус")}>
      <div className="focus-list">
        {active.map((i) => (
          <div key={i.id}>
            <button className="focus-open" onClick={i.run}>
              <small>{i.type}</small>
              <strong>{i.name}</strong>
              {i.next && <span>{i.next}</span>}
            </button>
            <button
              className="s-ib"
              title={t("Махни от фокус")}
              disabled={ctx.api.saving}
              onClick={() => void toggleFocus(ctx, i.id)}
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
      {active.length < 3 && (
        <HomeAdd click={() => ctx.open({ type: "focus" })}>{t("Избери до три теми")}</HomeAdd>
      )}
    </HomeCard>
  );
}
