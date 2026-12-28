"use client";

import { useEffect, useRef } from "react";
import { radius } from "../ui/contourGeometry";

type Peak = { x: number; y: number; rx: number; ry: number; variant: number };

// Blend distances before tracing. Nearby hills share a saddle instead of crossing rings.
function elevation(x: number, y: number, peaks: Peak[]) {
  let nearest = Infinity;
  for (const peak of peaks) {
    const dx = (x - peak.x) / peak.rx,
      dy = (y - peak.y) / peak.ry;
    const distance =
      (Math.sqrt(dx * dx + dy * dy) - radius(Math.atan2(dy, dx), peak.variant)) * Math.min(peak.rx, peak.ry);
    const blend = Math.max(0, 40 - Math.abs(nearest - distance));
    nearest = Math.min(nearest, distance) - (blend * blend) / 160;
  }
  return nearest;
}

const step = 5;
const levels = [10, 22, 38, 58, 83, 114, 151, 195, 245, 305, 375, 455, 545];
function paint(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  const rect = canvas.getBoundingClientRect();
  const { width, height } = rect;
  if (!ctx || !width || !height) return;
  const peaks: Peak[] = [];
  for (const svg of canvas.parentElement!.querySelectorAll<SVGElement>(".atlas-peak svg")) {
    const r = svg.getBoundingClientRect();
    if (r.width && r.height)
      peaks.push({
        x: r.left - rect.left + r.width / 2,
        y: r.top - rect.top + r.height / 2,
        rx: r.width / 2,
        ry: r.height / 2,
        variant: Number(svg.dataset.variant),
      });
  }
  // The left edge continues beyond the visible map.
  if (width > 780 || !peaks.length)
    peaks.push(
      { x: width * 0.08, y: -55, rx: 160, ry: 112, variant: 1 },
      { x: width * 0.1, y: height + 82, rx: 130, ry: 123, variant: 3 },
    );
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  ctx.scale(scale, scale);
  const columns = Math.ceil(width / step) + 1;
  const rows = Math.ceil(height / step) + 1;
  const values = new Float32Array(columns * rows);
  for (let i = 0; i < values.length; i++)
    values[i] = elevation((i % columns) * step, Math.floor(i / columns) * step, peaks);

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
