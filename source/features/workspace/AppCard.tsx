"use client";

import { Pencil, Star } from "lucide-react";
import { type AppLink, simAppID } from "@/domain/workspace/model";
import type { Context } from "./context";
import { t as uiText } from "@/i18n";
import { Sign } from "../shared/Sign";
import { ButtonIcon } from "../shared/ButtonIcon";

export function AppCard({ app, ctx, full = false }: { app: AppLink; ctx: Context; full?: boolean }) {
  const { prefs, api, open } = ctx;
  return (
    <article
      draggable={full}
      onDragStart={(e) => e.dataTransfer.setData("summit/app", app.id)}
      onContextMenu={(e) => {
        e.preventDefault();
        open({ type: "app", entry: app });
      }}
      className={"s-app" + (full ? " full" : "")}
    >
      <a
        href={app.url}
        target={app.id !== simAppID && prefs.external ? "_blank" : "_self"}
        rel="noreferrer"
        aria-label={uiText("Отвори ") + app.name}
      >
        <Sign item={app} />
        <span className="s-app-title">{app.name}</span>
        {full && (
          <small>
            {ctx.categories.find((c) => c.id === app.group)?.name ||
              uiText(app.group.startsWith("category-") ? "Други" : app.group)}
          </small>
        )}
      </a>
      <div className="s-app-actions">
        {full && (
          <ButtonIcon label={uiText("Редактирай ") + app.name} click={() => open({ type: "app", entry: app })}>
            <Pencil size={15} />
          </ButtonIcon>
        )}
        <ButtonIcon
          label={(app.star ? uiText("Премахни от любими · ") : uiText("Добави в любими · ")) + app.name}
          disabled={api.saving}
          extra={app.star ? "starred" : ""}
          click={() =>
            api.store(
              { ...app, star: !app.star },
              app.star ? uiText("Премахнато от любими") : uiText("Добавено в любими"),
            )
          }
        >
          <Star size={17} fill={app.star ? "currentColor" : "none"} />
        </ButtonIcon>
      </div>
    </article>
  );
}
