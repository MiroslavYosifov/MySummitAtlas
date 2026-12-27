"use client";

import { useId, type ReactNode } from "react";
import type { Tone } from "@/shared/workspace/model";
import { t } from "../i18n";

// Heights above the baseline, sampled at equal horizontal intervals.
const ridge = [10, 12, 15, 16, 19, 23, 21, 27, 35, 40, 38, 48, 58, 62, 76, 88, 87, 105, 121, 120, 139];
const width = 400;
const height = 146;
const step = width / (ridge.length - 1);
const at = (i: number) => ridge[Math.max(0, Math.min(i, ridge.length - 1))];

// The marker and SVG share the same cubic curve, including between sample points.
const segments = ridge.slice(1).map((end, i) => ({
  start: at(i),
  a: at(i) + (end - at(i - 1)) / 6,
  b: end - (at(i + 2) - at(i)) / 6,
  end,
}));

function contour(scale: number) {
  const y = (v: number) => (height - v * scale).toFixed(2);
  return (
    "M0 " +
    y(ridge[0]) +
    segments
      .map(
        ({ a, b, end }, i) =>
          `C${((i + 1 / 3) * step).toFixed(2)} ${y(a)} ${((i + 2 / 3) * step).toFixed(2)} ${y(b)} ${(i + 1) * step} ${y(end)}`,
      )
      .join("")
  );
}

const contours = [1, 0.9, 0.8, 0.68, 0.55, 0.4].map(contour);

function elevation(x: number) {
  const i = Math.min(Math.floor(x / step), segments.length - 1);
  const u = x / step - i;
  const { start, a, b, end } = segments[i];
  return start * (1 - u) ** 3 + 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + end * u ** 3;
}

function Trail({ percent }: { percent: number }) {
  const id = useId();
  const progress = (width * percent) / 100;
  const x = Math.max(12, Math.min(width - 12, progress));
  const lines = contours.map((d, i) => (
    <path
      key={i}
      d={d}
      fill="none"
      stroke="currentColor"
      strokeOpacity={[1, 0.8, 0.65, 0.5, 0.36, 0.25][i]}
      strokeWidth={[1.8, 1.45, 1.15, 0.9, 0.7, 0.5][i]}
      vectorEffect="non-scaling-stroke"
    />
  ));
  return (
    <span className="progress-trail" aria-hidden="true">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x - 68} x2={x + 30} y1="0" y2="0">
            <stop stopColor="var(--color)" stopOpacity=".33" />
            <stop offset="1" stopColor="var(--color)" stopOpacity="0" />
          </linearGradient>
          <clipPath id={id + "-progress"}>
            <rect width={progress} height={height} />
          </clipPath>
          <g id={id + "-lines"}>{lines}</g>
        </defs>
        <g className="trail-rest">
          {contours.slice(2).map((d) => (
            <path key={d} d={d + "V" + height + "H0Z"} fill="currentColor" opacity=".075" />
          ))}
          <use href={"#" + id + "-lines"} />
        </g>
        {percent > 0 && (
          <g color="var(--color)">
            <path d={contours[1] + "V" + height + "H0Z"} fill={`url(#${id})`} />
            <g clipPath={`url(#${id}-progress)`}>
              <use href={"#" + id + "-lines"} />
            </g>
          </g>
        )}
      </svg>
      <span
        className="trail-dot"
        data-started={percent > 0}
        style={{ left: (x / width) * 100 + "%", bottom: (elevation(x) / height) * 100 + "%" }}
      />
    </span>
  );
}

export function ProgressCard({
  name,
  tone,
  stats,
  unit,
  actions,
  children,
  open,
}: {
  name: string;
  tone: Tone;
  stats: { done: number; total: number; percent: number };
  unit: string;
  actions: ReactNode;
  children: ReactNode;
  open: () => void;
}) {
  return (
    <article className={"progress-card " + tone}>
      <button type="button" className="progress-open" onClick={open}>
        <Trail percent={stats.percent} />
        <strong title={name}>{name}</strong>
        <span className="progress-count">
          <b>{stats.percent}%</b> · {stats.done} {t("от")} {stats.total} {unit}
        </span>
        {children}
      </button>
      <div className="progress-actions">{actions}</div>
    </article>
  );
}
