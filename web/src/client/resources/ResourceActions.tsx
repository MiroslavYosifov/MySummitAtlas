"use client";

import { type ReactNode, useState } from "react";
import { Ellipsis, Pin } from "lucide-react";
import type { Context } from "../core/context";
import { ShareDialog } from "../sharing/ShareDialog";
import { Menu } from "../ui/Menu";
import { t } from "../i18n";
import {
  actions,
  resourceHandlers,
  togglePin,
  type Action,
  type Handlers,
  type Pinnable,
  type Resource,
  type Study,
} from "./handlers";

export function ResourceActionMenu({
  ctx,
  name,
  handlers,
  labels = {},
  children,
}: {
  ctx: Context;
  name: string;
  handlers: Handlers;
  labels?: Partial<Record<Action, string>>;
  children?: ReactNode;
}) {
  return (
    <Menu
      floating
      className="s-ib resource-more"
      label={t("Опции") + " · " + name}
      button={<Ellipsis size={19} />}
    >
      {(close) => (
        <>
          {children}
          {(Object.keys(actions) as Action[]).map((key) => {
            const run = handlers[key];
            if (!run) return null;
            const [Icon, label] = actions[key];
            return (
              <button
                type="button"
                key={key}
                className={key === "delete" ? "menu-delete" : undefined}
                disabled={ctx.api.saving}
                onClick={() => {
                  close();
                  run();
                }}
              >
                <Icon aria-hidden="true" />
                {t(labels[key] ?? label)}
              </button>
            );
          })}
        </>
      )}
    </Menu>
  );
}

export function ResourcePinButton({ ctx, item }: { ctx: Context; item: Pinnable }) {
  const label = t(item.pin ? "Откачи" : "Закачи");
  return (
    <button
      type="button"
      className="s-ib resource-pin"
      data-pinned={!!item.pin}
      aria-label={label + " · " + item.name}
      title={label}
      disabled={ctx.api.saving}
      onClick={() => void togglePin(ctx, item)}
    >
      <Pin size={17} fill={item.pin ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}

// Cards show a pin next to the menu. Detail pages keep every action inside it.
export function ResourceActions({
  ctx,
  item,
  detail = false,
  study,
}: {
  ctx: Context;
  item: Resource;
  detail?: boolean;
  study?: Study;
}) {
  const [sharing, share] = useState(false);
  return (
    <div className="resource-actions" data-tutorial-id={detail ? "record-menu" : undefined}>
      {!detail && item.kind !== "lab" && <ResourcePinButton ctx={ctx} item={item} />}
      <ResourceActionMenu
        ctx={ctx}
        name={item.name}
        handlers={resourceHandlers(ctx, item, { detail, study, share: () => share(true) })}
        labels={item.kind === "course" ? { edit: "Редактирай пътеката" } : undefined}
      />
      {sharing && <ShareDialog target={item.id} name={item.name} close={() => share(false)} />}
    </div>
  );
}
