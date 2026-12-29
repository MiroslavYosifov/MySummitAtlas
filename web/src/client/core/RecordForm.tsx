"use client";

import { type ReactNode, useState, type FormEvent } from "react";
import { Trash2, type LucideIcon } from "lucide-react";
import type { Context } from "./context";
import { Dialog } from "../ui/Dialog";
import { t as uiText } from "../i18n";
import { Notice } from "../ui/Notice";
import { ButtonIcon } from "../ui/ButtonIcon";

export function Form({
  icon,
  ctx,
  title,
  children,
  dirty,
  existing,
  save,
  remove,
  info,
  discard,
  confirmRemove = false,
  preventRemove = false,
}: {
  icon: LucideIcon;
  ctx: Context;
  title: string;
  children: ReactNode | ((actions: { close: () => void; requestRemove: () => void }) => ReactNode);
  dirty: boolean;
  existing: boolean;
  save: () => Promise<void>;
  remove: () => Promise<void>;
  info: string;
  discard?: () => void;
  confirmRemove?: boolean;
  preventRemove?: boolean;
}) {
  const [confirm, ask] = useState<"remove" | "discard" | null>(confirmRemove && existing ? "remove" : null);
  const { open, api } = ctx;
  function close() {
    if (api.saving) return;
    if (confirmRemove) open(null);
    else if (confirm) ask(null);
    else if (dirty) ask("discard");
    else open(null);
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!api.saving) void save();
  };
  return (
    <Dialog
      custom={!confirm && typeof children === "function"}
      icon={confirm || typeof children === "function" ? undefined : icon}
      title={
        confirm === "remove" ? uiText("Потвърди изтриването") : confirm ? uiText("Незапазени промени") : title
      }
      close={close}
    >
      {confirm ? (
        <>
          <div className="s-fields">
            <p>{confirm === "remove" ? info : uiText("Да отхвърля ли незапазените промени?")}</p>
            <Notice inline api={api} />
          </div>
          <div className="s-modal-actions">
            <button className="s-btn" onClick={close}>
              {confirmRemove ? uiText("Отказ") : uiText("Назад")}
            </button>
            <button
              className="s-btn danger"
              disabled={api.saving}
              onClick={() => (confirm === "remove" ? remove() : (discard?.(), open(null)))}
            >
              {confirm === "remove" ? uiText("Изтрий") : uiText("Отхвърли")}
            </button>
          </div>
        </>
      ) : typeof children === "function" ? (
        children({ close, requestRemove: () => ask("remove") })
      ) : (
        <form onSubmit={submit}>
          <div className="s-fields">{children}</div>
          <Notice inline api={api} />
          <div className="s-modal-actions">
            {existing && !preventRemove && (
              <ButtonIcon
                extra="s-delete"
                label={uiText("Изтрий")}
                disabled={api.saving}
                click={() => ask("remove")}
              >
                <Trash2 size={17} />
              </ButtonIcon>
            )}
            <button type="button" className="s-btn" disabled={api.saving} onClick={close}>
              {uiText("Отказ")}
            </button>
            <button className="s-btn accent" disabled={api.saving} type="submit">
              {api.saving ? uiText("Запазване…") : existing ? uiText("Запази") : uiText("Добави")}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
