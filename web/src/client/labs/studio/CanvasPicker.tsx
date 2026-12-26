"use client";

import { Check, Link2, PanelsTopLeft, Pencil, Plus, Trash2 } from "lucide-react";
import type { LabState } from "@/shared/labs/types";
import { t as uiText } from "../../i18n";
import { ButtonIcon } from "../../ui/ButtonIcon";

export function CanvasPicker({
  state,
  busy,
  linked,
  load,
  copyAddress,
  settings,
}: {
  state: LabState;
  busy: boolean;
  linked: string;
  load: (canvas: string) => void;
  copyAddress: () => void;
  settings: (kind: "create" | "rename" | "remove") => void;
}) {
  const active = state.active;
  return (
    <div className="ls-row ls-chooser">
      {active && (
        <>
          <div className="ls-canvases" role="group" aria-label={uiText("Платна")}>
            {state.items.map((item) => (
              <button
                key={item.canvas}
                aria-pressed={item.canvas === active.canvas}
                disabled={busy}
                onClick={() => {
                  if (item.canvas !== active.canvas) load(item.canvas);
                }}
              >
                <PanelsTopLeft size={16} />
                {item.title}
              </button>
            ))}
          </div>
          <ButtonIcon
            label={
              linked === active.canvas
                ? uiText("Връзката е копирана")
                : uiText("Копирай връзка към моето платно")
            }
            disabled={busy}
            click={copyAddress}
          >
            {linked === active.canvas ? (
              <Check size={16} />
            ) : (
              <Link2 size={16} />
            )}
          </ButtonIcon>
          <ButtonIcon
            label={uiText("Преименувай платното")}
            disabled={busy}
            click={() => settings("rename")}
          >
            <Pencil size={16} />
          </ButtonIcon>
          <ButtonIcon
            label={uiText("Изтрий платното")}
            disabled={busy}
            click={() => settings("remove")}
          >
            <Trash2 size={16} />
          </ButtonIcon>
        </>
      )}
      <button
        type="button"
        className="s-btn accent ls-new-canvas"
        disabled={busy || state.items.length >= 12}
        title={uiText("До 12 платна на задача")}
        onClick={() => settings("create")}
      >
        <Plus size={17} />
        {uiText("Ново платно")}
      </button>
    </div>
  );
}
