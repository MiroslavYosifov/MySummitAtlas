"use client";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  X,
  Check,
  ChartLine,
  Clapperboard,
  SquareMousePointer,
  Cpu,
  Database,
  ClipboardList,
  TestTubeDiagonal,
  GitBranch,
  CalendarDays,
  ListChecks,
} from "lucide-react";
import { day, type Level, type Area, type Stage, type Task } from "./model";
const areaIcons = {
  Editor: SquareMousePointer,
  Engine: Cpu,
  Backend: Database,
  Recording: Clapperboard,
  Replay: GitBranch,
  Analytics: ChartLine,
  Planning: ClipboardList,
  Testing: TestTubeDiagonal,
};
export function Tag({ area }: { area: Area }) {
  const Icon = areaIcons[area];
  return (
    <span className={"tag " + area}>
      <Icon size={14} strokeWidth={2} />
      {area}
    </span>
  );
}
export function Priority({ level, text }: { level: Level; text?: boolean }) {
  const n = level === "High" ? 3 : level === "Medium" ? 2 : 1;
  return (
    <span className={"priority " + level} title={level + " priority"} aria-label={level + " priority"}>
      <svg width="17" height="16" viewBox="0 0 17 16" aria-hidden>
        {[0, 1, 2].map((i) => (
          <rect
            key={i}
            x={1 + i * 5.2}
            width="3.1"
            y={10 - i * 4}
            height={5 + i * 4}
            rx=".85"
            fill={i < n ? "currentColor" : "#dce1ea"}
          />
        ))}
      </svg>
      {text && <span>{level}</span>}
    </span>
  );
}
export function Status({ value }: { value: Stage }) {
  return (
    <span className={"status s" + value.replace(" ", "")} aria-hidden>
      {value === "Done" ? <Check size={12} strokeWidth={3.1} /> : null}
    </span>
  );
}
export function Checks({ task: t }: { task: Task }) {
  const n = t.steps.filter((s) => s.done).length;
  return t.steps.length ? (
    <span
      className={"checks" + (n === t.steps.length ? " complete" : "")}
      title={n + " of " + t.steps.length + " checklist items complete"}
    >
      <ListChecks size={16} />
      {n}/{t.steps.length}
    </span>
  ) : null;
}
export function DateLabel({ date }: { date: string }) {
  if (!date) return null;
  return (
    <span className="date-label" title={day(date)}>
      <CalendarDays size={14} />
      {new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
    </span>
  );
}
type MenuProps = {
  label: string;
  trigger: ReactNode;
  className?: string;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
  wide?: boolean;
};
export function Menu({
  label,
  trigger,
  className = "icon-button",
  children,
  align = "right",
  wide = false,
}: MenuProps) {
  const wrap = useRef<HTMLDivElement>(null),
    btn = useRef<HTMLButtonElement>(null),
    popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    if (!open) return;
    const root = wrap.current!,
      b = btn.current!,
      p = popup.current!;
    function place() {
      const r = b.getBoundingClientRect(),
        width = p.offsetWidth;
      p.style.maxHeight = window.innerHeight - 24 + "px";
      const h = p.offsetHeight;
      p.style.left =
        Math.max(
          12,
          Math.min(window.innerWidth - width - 12, align === "right" ? r.right - width : r.left),
        ) + "px";
      p.style.top =
        Math.max(
          12,
          Math.min(
            window.innerHeight - h - 12,
            r.bottom + 8 + h > window.innerHeight - 12 && r.top > h + 8 ? r.top - h - 8 : r.bottom + 8,
          ),
        ) + "px";
    }
    const outside = (e: Event) => {
      if (!root.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        b.focus();
      }
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open, align]);
  return (
    <div ref={wrap} className="menu-wrap" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={className}
        aria-label={label}
        aria-expanded={open}
        ref={btn}
        title={label}
        onClick={() => setOpen(!open)}
      >
        {trigger}
      </button>
      {open && (
        <div className={"popup" + (wide ? " wide" : "")} ref={popup} role="group" aria-label={label}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
export function Dialog({
  title,
  children,
  close,
  small = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  small?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const initial = dialog.querySelector<HTMLElement>("[data-first]");
    if (initial) initial.focus({ preventScroll: true });
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={small ? "small" : ""}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialog-inner">
        <div className="dialog-heading">
          <h2>{title}</h2>
          <button className="icon-button" aria-label="Close dialog" type="button" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Choice({
  options,
  value,
  change,
  label,
}: {
  options: readonly string[];
  value: string;
  change: (s: string) => void;
  label: string;
}) {
  return (
    <label className="field">
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
export function Empty({
  heading,
  body,
  children,
}: {
  heading: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <h3>{heading}</h3>
      <p>{body}</p>
      {children}
    </div>
  );
}
