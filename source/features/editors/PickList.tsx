"use client";

import { Star, Pin, Plus } from "lucide-react";
import type { Context } from "../workspace/context";
import { Dialog } from "../shared/Dialog";
import { t as uiText } from "@/i18n";
import { simID } from "@/domain/workspace/model";
import { Sign } from "../shared/Sign";
import { Notice } from "../shared/Notice";

export function PickList({ ctx, pins = false }: { ctx: Context; pins?: boolean }) {
  const items = pins ? [...ctx.projects, ...ctx.courses, ...ctx.cards, ...ctx.boards] : ctx.apps;
  const close = () => ctx.open(null);
  return (
    <Dialog title={pins ? uiText("Закачени връзки") : uiText("Любими приложения")} close={close} compact>
      <div className="s-choices">
        {items.map((it) => {
          const chosen = it.kind === "app" ? it.star : it.pin;
          const Icon = it.kind === "app" ? Star : Pin;
          return (
            <button
              key={it.id}
              aria-pressed={chosen}
              disabled={ctx.api.saving}
              onClick={() =>
                ctx.api.store(
                  it.kind === "app"
                    ? { ...it, star: !chosen }
                    : it.id === simID
                      ? { ...ctx.prefs, simPin: !chosen }
                      : { ...it, pin: !chosen },
                  "",
                )
              }
            >
              <Sign item={it} />
              <span>{it.name}</span>
              <Icon
                className={chosen ? (pins ? "pinned" : "gold") : ""}
                fill={chosen ? "currentColor" : "none"}
                size={18}
              />
            </button>
          );
        })}
      </div>
      <Notice inline api={ctx.api} />
      <div className="s-modal-actions">
        {!pins && (
          <button className="s-link" style={{ marginRight: "auto" }} onClick={ctx.addApp}>
            <Plus size={16} />
            {uiText("Ново приложение")}
          </button>
        )}
        <button className="s-btn accent" onClick={close}>
          {uiText("Готово")}
        </button>
      </div>
    </Dialog>
  );
}
