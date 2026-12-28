"use client";

import { PenTool } from "lucide-react";
import type { ReactNode } from "react";
import { t as uiText } from "../../i18n";
import { Dialog } from "../../ui/Dialog";

export function CanvasDialog({
  modal,
  title,
  name,
  rename,
  busy,
  notice,
  submit,
  close,
}: {
  modal: "create" | "rename" | "remove";
  title?: string;
  name: string;
  rename: (name: string) => void;
  busy: boolean;
  notice: ReactNode;
  submit: () => void;
  close: () => void;
}) {
  return (
    <Dialog
      icon={modal === "remove" ? undefined : PenTool}
      compact
      title={
        modal === "create"
          ? uiText("Нова визуализация")
          : modal === "rename"
            ? uiText("Преименувай визуализацията")
            : uiText("Изтриване на визуализация")
      }
      close={() => {
        if (!busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) submit();
        }}
      >
        <div className="s-fields">
          {modal === "remove" ? (
            <p>
              {uiText("Да изтрия ли „")}{title}{uiText("“ заедно с разговора и версиите? Задачата ще остане. Можеш да я върнеш от Настройки → Кошче.")}
            </p>
          ) : (
            <label className="s-field">
              {uiText("Име на визуализацията")}
              <input
                data-start
                required
                value={name}
                onFocus={(e) => e.target.select()}
                onChange={(e) => rename(e.target.value)}
                maxLength={64}
              />
            </label>
          )}
          {notice}
        </div>
        <div className="s-modal-actions">
          <button
            className="s-btn"
            type="button"
            disabled={busy}
            onClick={close}
          >
            {uiText("Отказ")}
          </button>
          <button
            className={
              "s-btn " + (modal === "remove" ? "danger" : "accent")
            }
            type="submit"
            disabled={busy || (!name.trim() && modal !== "remove")}
          >
            {modal === "create"
              ? uiText("Създай")
              : modal === "remove"
                ? uiText("Изтрий")
                : uiText("Запази")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
