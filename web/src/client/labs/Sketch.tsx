"use client";
import { useId, useState, type PointerEvent } from "react";
import { z } from "zod";
import {
  MousePointer2,
  Square,
  Circle,
  Diamond,
  MoveUpRight,
  Minus,
  Pencil,
  Type,
  Undo2,
  Redo2,
  Trash2,
} from "lucide-react";
import { t } from "../i18n";

const tools = [
  ["Избери", MousePointer2],
  ["Кутия", Square],
  ["Кръг", Circle],
  ["Ромб", Diamond],
  ["Стрелка", MoveUpRight],
  ["Линия", Minus],
  ["Молив", Pencil],
  ["Текст", Type],
] as const;
const shape = z.object({
  kind: z.number().int().min(1).max(7),
  x: z.number().finite(),
  y: z.number().finite(),
  w: z.number().finite(),
  h: z.number().finite(),
  text: z.string().max(100),
  points: z.array(z.tuple([z.number(), z.number()])),
});
type Shape = z.infer<typeof shape>;
const fence = "```summit-sketch\n";
const encode = (list: Shape[]) => fence + JSON.stringify(list) + "\n```";
export const blankSketch = encode([]);
export function sketch(value: string) {
  if (!value.startsWith(fence) || !value.trimEnd().endsWith("```")) return;
  try {
    return z.array(shape).parse(JSON.parse(value.trimEnd().slice(fence.length, -3)));
  } catch {
    return;
  }
}

export function Sketch({ items, change }: { items: Shape[]; change?: (value: string) => void }) {
  const marker = useId();
  const [tool, pick] = useState(0),
    [selected, select] = useState(-1);
  const [drag, set] = useState<{ x: number; y: number; i: number; item: Shape } | null>(null);
  const [past, back] = useState<Shape[][]>([]),
    [future, forward] = useState<Shape[][]>([]);
  function commit(list: Shape[]) {
    back([...past.slice(-29), items]);
    forward([]);
    change?.(encode(list));
  }
  function label(i: number, list = items) {
    const value = window.prompt(t("Текст"), list[i].text);
    if (value !== null) commit(list.map((s, k) => (k === i ? { ...s, text: value.slice(0, 100) } : s)));
  }
  function point(e: PointerEvent<SVGSVGElement>) {
    const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    return { x: Math.round(pos.x), y: Math.round(pos.y) };
  }
  function start(e: PointerEvent<SVGSVGElement>) {
    if (!change || e.button !== 0 || !e.isPrimary) return;
    const { x, y } = point(e);
    const i = tool
      ? items.length
      : Number((e.target as Element).closest("g[data-index]")?.getAttribute("data-index") ?? -1);
    select(i);
    if (i < 0) return;
    const item: Shape = tool ? { kind: tool, x, y, w: 0, h: 0, text: "", points: [[0, 0]] } : items[i];
    if (tool === 7) {
      label(i, [...items, item]);
      pick(0);
      return;
    }
    (e.target as Element).setPointerCapture(e.pointerId);
    set({ x, y, i, item });
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    if (!drag || !e.isPrimary) return;
    const { x, y } = point(e),
      dx = x - drag.x,
      dy = y - drag.y;
    const item = { ...drag.item };
    if (!tool) {
      item.x = items[drag.i].x + dx;
      item.y = items[drag.i].y + dy;
    } else if (tool === 6) item.points = [...item.points, [dx, dy]];
    else {
      item.w = dx;
      item.h = dy;
    }
    set({ ...drag, item });
  }
  const list = items.slice();
  if (drag) list[drag.i] = drag.item;
  return (
    <div className="lab-sketch">
      {change && (
        <div className="lab-pens">
          {tools.map(([name, Icon], i) => (
            <button
              key={name}
              aria-pressed={tool === i}
              onClick={() => {
                pick(i);
                select(-1);
              }}
            >
              <Icon size={16} />
              {t(name)}
            </button>
          ))}
          <button
            aria-label={t("Отмени действие")}
            disabled={!past.length}
            onClick={() => {
              forward([...future, items]);
              change(encode(past.at(-1)!));
              back(past.slice(0, -1));
              select(-1);
            }}
          >
            <Undo2 size={16} />
          </button>
          <button
            aria-label={t("Повтори")}
            disabled={!future.length}
            onClick={() => {
              back([...past, items]);
              change(encode(future.at(-1)!));
              forward(future.slice(0, -1));
              select(-1);
            }}
          >
            <Redo2 size={16} />
          </button>
          {items[selected] && (
            <button
              aria-label={t("Премахни")}
              onClick={() => {
                commit(items.filter((_, k) => k !== selected));
                select(-1);
              }}
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      )}
      <svg
        viewBox="0 0 960 400"
        style={{ touchAction: change ? "none" : "auto" }}
        onPointerDown={start}
        onPointerMove={move}
        onPointerCancel={() => set(null)}
        onPointerUp={() => {
          if (!drag) return;
          if (tool > 0 && tool < 6 && !drag.item.w && !drag.item.h) {
            commit(list.map((item, i) => i === drag.i ? { ...item, w: 90, h: 65 } : item));
          } else if (tool || items[drag.i].x !== drag.item.x || items[drag.i].y !== drag.item.y) commit(list);
          set(null);
          pick(0);
        }}
      >
        <defs>
          <marker
            id={marker}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0 0L9 5L0 10" fill="none" stroke="var(--ink)" />
          </marker>
        </defs>
        {list.map(({ x, y, w, h, kind, text, points }, i) => {
          const l = Math.min(0, w),
            top = Math.min(0, h),
            a = Math.abs(w),
            b = Math.abs(h);
          return (
            <g
              key={i}
              data-index={i}
              transform={"translate(" + x + " " + y + ")"}
              stroke={i === selected ? "var(--accent)" : kind === 2 ? "var(--success)" : "var(--ink)"}
              strokeWidth={i === selected ? 3 : 2}
              fill="var(--faint)"
              onDoubleClick={() => change && label(i)}
            >
              {kind === 1 ? (
                <rect x={l} y={top} width={a} height={b} />
              ) : kind === 2 ? (
                <ellipse cx={w / 2} cy={h / 2} rx={a / 2} ry={b / 2} fill="var(--success-bg)" />
              ) : kind === 3 ? (
                <polygon points={[w / 2, 0, w, h / 2, w / 2, h, 0, h / 2].join(" ")} />
              ) : kind === 6 ? (
                <polyline points={points.join(" ")} fill="none" stroke="var(--sunset)" />
              ) : kind !== 7 ? (
                <line x2={w} y2={h} markerEnd={kind === 4 ? "url(#" + marker + ")" : undefined} />
              ) : null}
              <text
                x={w / 2}
                y={h / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                stroke="none"
                fill="var(--ink)"
                fontSize="18"
              >
                {text}
              </text>
            </g>
          );
        })}
      </svg>
      {change && <small>{t("Натисни фигура, за да я промениш. Двоен клик за текст.")}</small>}
    </div>
  );
}
