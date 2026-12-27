"use client";

import { useEffect, useRef } from "react";
import { Check, Link2, PanelsTopLeft, Pencil, Trash2 } from "lucide-react";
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
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const button = selected.current;
    const strip = button?.parentElement;
    if (!button || !strip) return;
    const { left, right } = button.getBoundingClientRect();
    const bounds = strip.getBoundingClientRect();
    if (left < bounds.left) strip.scrollLeft += left - bounds.left;
    else if (right > bounds.right) strip.scrollLeft += right - bounds.right;
  }, [active?.canvas]);
  if (!active) return null;
  return (
    <div className="ls-row ls-chooser">
      <div className="ls-canvases" role="group" aria-label={uiText("Платна")}>
        {state.items.map((item) => (
          <button
            key={item.canvas}
            ref={item.canvas === active.canvas ? selected : undefined}
            title={item.title}
            aria-pressed={item.canvas === active.canvas}
            disabled={busy}
            onClick={() => {
              if (item.canvas !== active.canvas) load(item.canvas);
            }}
          >
            <PanelsTopLeft size={16} />
            <span>{item.title}</span>
          </button>
        ))}
      </div>
      <ButtonIcon
        label={
          linked === active.canvas ? uiText("Връзката е копирана") : uiText("Копирай връзка към моето платно")
        }
        disabled={busy}
        click={copyAddress}
      >
        {linked === active.canvas ? <Check size={16} /> : <Link2 size={16} />}
      </ButtonIcon>
      <ButtonIcon label={uiText("Преименувай платното")} disabled={busy} click={() => settings("rename")}>
        <Pencil size={16} />
      </ButtonIcon>
      <ButtonIcon label={uiText("Изтрий платното")} disabled={busy} click={() => settings("remove")}>
        <Trash2 size={16} />
      </ButtonIcon>
    </div>
  );
}
