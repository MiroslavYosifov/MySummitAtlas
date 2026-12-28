"use client";

import { useEffect, useRef } from "react";
import { flatten, peakShapes, reach } from "./peakShape";

type Peak = { x: number; y: number; size: number; seed: number };

// Add the hills up before tracing. Nearby ones share a saddle instead of crossing rings.
// At 1 the line would run along the foot of a peak, at 2 it is twice as far from its centre.
function distance(x: number, y: number, peaks: Peak[]) {
  let sum = 0;
  for (const peak of peaks) {
    const dx = x - peak.x,
      dy = (y - peak.y) / flatten;
    const away = Math.sqrt(dx * dx + dy * dy) / (peak.size * reach(Math.atan2(dy, dx), peak.seed));
    sum += Math.exp(-3.2 * away);
  }
  return -Math.log(sum) / 3.2;
}

const step = 5;
const levels = [1.58, 1.84, 2.15, 2.6, 3.2];
function paint(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  const rect = canvas.getBoundingClientRect();
  const { width, height } = rect;
  if (!ctx || !width || !height) return;
  const peaks: Peak[] = [];
  for (const svg of canvas.parentElement!.querySelectorAll<SVGElement>(".atlas-peak svg")) {
    const r = svg.getBoundingClientRect();
    const { seed, left, top, width: wide, height: tall } = peakShapes[Number(svg.dataset.shape)];
    if (r.width && r.height)
      peaks.push({
        x: r.left - rect.left - (left / wide) * r.width,
        y: r.top - rect.top - (top / tall) * r.height,
        size: (100 * r.width) / wide,
        seed,
      });
  }
  if (!peaks.length) peaks.push({ x: width * 0.2, y: height * 0.5, size: 100, seed: 1.9 });
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  ctx.scale(scale, scale);
  const columns = Math.ceil(width / step) + 1;
  const rows = Math.ceil(height / step) + 1;
  const values = new Float32Array(columns * rows);
  for (let i = 0; i < values.length; i++)
    values[i] = distance((i % columns) * step, Math.floor(i / columns) * step, peaks);

  // Linear interpolation on triangles gives each level a single unambiguous segment.
  ctx.beginPath();
  const triangle = (a: number, b: number, c: number, level: number) => {
    const va = values[a],
      vb = values[b],
      vc = values[c];
    if (va < level === vb < level && vb < level === vc < level) return;
    if (va < level === vb < level) [a, c] = [c, a];
    else if (va < level === vc < level) [a, b] = [b, a];
    const x = (a % columns) * step,
      y = Math.floor(a / columns) * step;
    const u = (level - values[a]) / (values[b] - values[a]);
    const v = (level - values[a]) / (values[c] - values[a]);
    ctx.moveTo(x + u * ((b % columns) * step - x), y + u * (Math.floor(b / columns) * step - y));
    ctx.lineTo(x + v * ((c % columns) * step - x), y + v * (Math.floor(c / columns) * step - y));
  };
  for (let y = 1; y < rows; y++) {
    for (let x = 1; x < columns; x++) {
      const i = y * columns + x;
      const a = i - columns - 1,
        b = i - columns,
        c = i - 1;
      const lo = Math.min(values[a], values[b], values[c], values[i]);
      const hi = Math.max(values[a], values[b], values[c], values[i]);
      for (const level of levels) {
        if (level > hi) break;
        if (level <= lo) continue;
        triangle(a, b, i, level);
        triangle(a, c, i, level);
      }
    }
  }
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#88a5c926";
  ctx.stroke();
}

export function AtlasTerrain() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const host = canvas.parentElement!;
    let frame = 0;
    function schedule() {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          paint(canvas);
        });
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(canvas);
    for (const peak of host.querySelectorAll(".atlas-peak svg")) observer.observe(peak);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return <canvas className="atlas-terrain" ref={ref} aria-hidden="true" />;
}
