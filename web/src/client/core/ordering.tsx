"use client";

import { ArrowDownUp, GripVertical, ChevronUp, ChevronDown } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";
import type { Context, ExtraModal } from "./context";
import { type OrderKey, move } from "@/shared/workspace/catalog";
import { ButtonIcon } from "../ui/ButtonIcon";
import { t as uiText } from "../i18n";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";

export function OrderButton({
  ctx,
  scope,
  list,
  title,
}: {
  ctx: Context;
  scope: OrderKey;
  list: { id: string; name: string }[];
  title: string;
}) {
  return list.length > 1 ? (
    <ButtonIcon
      label={uiText("Подреди · ") + title}
      click={() => ctx.open({ type: "order", scope, list, title })}
    >
      <ArrowDownUp size={17} />
    </ButtonIcon>
  ) : null;
}

export function useSort<T>(list: T[], save: (next: T[]) => void) {
  const start = useRef(-1);
  const [over, highlight] = useState(-1);
  function clear() {
    start.current = -1;
    highlight(-1);
  }
  function destination(e: PointerEvent<HTMLSpanElement>) {
    const item = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-pos]");
    if (!item || item.parentElement !== e.currentTarget.closest("[data-pos]")?.parentElement) return -1;
    return Number(item.getAttribute("data-pos"));
  }
  return {
    row: (i: number) => ({ "data-pos": i, "data-drag": i === over || undefined }),
    grip: (i: number) => (
      <span
        className="x-grip"
        title={uiText("Премести с влачене")}
        onPointerDown={(e: PointerEvent<HTMLSpanElement>) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = i;
          highlight(i);
        }}
        onPointerMove={(e) => {
          if (start.current < 0 || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          highlight(destination(e));
          const panel = e.currentTarget.closest(".x-rows");
          const viewport = panel?.getBoundingClientRect();
          const by =
            e.clientY < (viewport?.top ?? 0) + 40
              ? -13
              : e.clientY > (viewport?.bottom ?? window.innerHeight) - 40
                ? 13
                : 0;
          if (by) (panel || window).scrollBy(0, by);
        }}
        onPointerCancel={clear}
        onLostPointerCapture={clear}
        onPointerUp={(e) => {
          if (start.current < 0 || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const next = move(list, start.current, destination(e));
          clear();
          if (next !== list) save(next);
        }}
      >
        <GripVertical size={18} />
      </span>
    ),
    controls: (i: number, name: string) => (
      <>
        <ButtonIcon
          label={uiText("Премести напред · ") + name}
          disabled={!i}
          click={() => save(move(list, i, i - 1))}
        >
          <ChevronUp size={16} />
        </ButtonIcon>
        <ButtonIcon
          label={uiText("Премести назад · ") + name}
          disabled={i === list.length - 1}
          click={() => save(move(list, i, i + 1))}
        >
          <ChevronDown size={16} />
        </ButtonIcon>
      </>
    ),
  };
}

export function OrderDialog({ ctx, m }: { ctx: Context; m: Extract<ExtraModal, { type: "order" }> }) {
  const [list, sort] = useState(m.list);
  const drag = useSort(list, sort);
  const close = () => ctx.open(null);
  const ordered = [
    ...list,
    ...(m.scope === "cards" ? ctx.cards : m.scope === "apps" ? ctx.apps : []).filter(
      (x) => !list.some((l) => l.id === x.id),
    ),
  ];
  return (
    <Dialog title={uiText("Подреди · ") + m.title} close={close} compact>
      <div className="s-fields x-rows">
        {list.map((x, i) => (
          <div className="x-order" key={x.id} {...drag.row(i)}>
            {drag.grip(i)}
            <b>{x.name}</b>
            {drag.controls(i, x.name)}
          </div>
        ))}
        <Notice inline api={ctx.api} />
      </div>
      <div className="s-modal-actions">
        <button className="s-btn" onClick={close}>
          {uiText("Отказ")}
        </button>
        <button
          className="s-btn accent"
          disabled={ctx.api.saving}
          onClick={async () => {
            if (
              await ctx.api.store({
                ...ctx.prefs,
                order: { ...ctx.prefs.order, [m.scope]: ordered.map((x) => x.id) },
              })
            )
              close();
          }}
        >
          {uiText("Запази")}
        </button>
      </div>
    </Dialog>
  );
}
