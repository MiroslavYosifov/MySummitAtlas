"use client";

import { useEffect, useRef } from "react";

type Brush = CanvasRenderingContext2D;
type Point = [number, number];
const height = 160;
const pad = 32;

function shape(ctx: Brush, fill: string | CanvasGradient, points: Point[]) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

function glow(ctx: Brush, x: number, y: number, radius: number, color: string) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, color.slice(0, 7) + "00");
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function dot(ctx: Brush, x: number, y: number, r: number, color: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

// Draw the landscape once per size and palette. Only the layer offsets change on pointer movement.
function landscape(width: number, scale: number, daylight: boolean) {
  function layer(paint: (ctx: Brush) => void) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil((width + 2 * pad) * scale);
    canvas.height = Math.ceil((height + 2 * pad) * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas;
    ctx.scale(scale, scale);
    ctx.translate(pad, pad);
    paint(ctx);
    return canvas;
  }

  const peak = width > 235 ? width * 0.835 : width - 23;
  const top = width > 235 ? 70 : 86;
  const sky = layer((ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, daylight ? "#ffffff" : "#14283e");
    gradient.addColorStop(1, daylight ? "#e9f5ff" : "#193e58");
    ctx.fillStyle = gradient;
    ctx.fillRect(-pad, -pad, width + 2 * pad, height + 2 * pad);
    if (daylight) {
      const sun = width - 24;
      glow(ctx, sun, 25, 38, "#ffca704f");
      dot(ctx, sun, 25, Math.min(11, width * 0.065), "#ffbb61");
      return;
    }
    const stars = [
      [-36, 28],
      [-18, 10],
      [13, 18],
      [30, 8],
      [13, 18],
      [25, 45],
      [-2, 53],
      [13, 18],
      [-36, 28],
    ];
    for (const [x, y] of stars) {
      const px = peak + x;
      glow(ctx, px, y, 4, "#ffffff55");
      dot(ctx, px, y, 1, "#ffffff77");
    }
    // A faint fixed constellation stays visible between pointer interactions.
    ctx.beginPath();
    for (const [x, y] of stars) ctx.lineTo(peak + x, y);
    ctx.strokeStyle = "#ffffff24";
    ctx.lineWidth = 0.7;
    ctx.stroke();
  });
  const mountains = layer((ctx) => {
    ctx.fillStyle = daylight ? "#dcebf6" : "#1d4359";
    ctx.beginPath();
    ctx.moveTo(-pad, 113);
    ctx.bezierCurveTo(width * 0.24, 104, width * 0.44, 151, peak, 104);
    ctx.quadraticCurveTo(width * 0.96, 92, width + pad, 115);
    ctx.lineTo(width + pad, height + pad);
    ctx.lineTo(-pad, height + pad);
    ctx.fill();
    shape(ctx, daylight ? "#b6d5e9" : "#2d536a", [
      [peak - 86, 159],
      [peak - 29, top + 34],
      [peak, top],
      [peak + 19, top + 21],
      [peak + 30, 165],
    ]);
    shape(ctx, daylight ? "#90bad6" : "#17384c", [
      [peak, top],
      [peak + 17, top + 15],
      [width + pad, top + 50],
      [width + pad, 184],
      [peak + 15, 171],
    ]);
    shape(ctx, daylight ? "#fff" : "#bad2e2", [
      [peak - 12, top + 14],
      [peak, top],
      [peak + 14, top + 15],
      [peak + 7, top + 13],
      [peak + 3, top + 22],
      [peak - 3, top + 11],
      [peak - 7, top + 19],
    ]);
  });
  const foreground = layer((ctx) => {
    ctx.fillStyle = daylight ? "#52789b" : "#8daaba";
    ctx.fillRect(peak + 3, top + 25, 1.3, 25);
    shape(ctx, "#ff833d", [
      [peak + 4, top + 25],
      [peak + 15, top + 29],
      [peak + 4, top + 33],
    ]);
    ctx.fillStyle = daylight ? "#c7dfef" : "#0d1f31";
    ctx.beginPath();
    ctx.moveTo(-pad, 130);
    ctx.bezierCurveTo(width * 0.31, 128, width * 0.58, 158, width * 0.86, 129);
    ctx.quadraticCurveTo(width, 114, width + pad, 120);
    ctx.lineTo(width + pad, height + pad);
    ctx.lineTo(-pad, height + pad);
    ctx.fill();
  });
  return [sky, mountains, foreground];
}

/** `contrast` paints daylight in the dark theme and night in the light one. */
export function MountainScene({ contrast = false }: { contrast?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const host = canvas.parentElement!;
    const shell = host.closest(".summit")!;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ctx = context;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0,
      daylight = false,
      frame = 0;
    let layers: HTMLCanvasElement[] = [];
    let x = 0,
      y = 0,
      targetX = 0,
      targetY = 0,
      strength = 0;
    let active = false;
    function draw() {
      frame = 0;
      const weight = reduced.matches ? 1 : 0.16;
      x += (targetX - x) * weight;
      y += (targetY - y) * weight;
      strength += (Number(active) - strength) * weight;
      if (Math.abs(strength - Number(active)) < 0.002) strength = Number(active);
      const dx = (x - 0.5) * strength,
        dy = (y - 0.5) * strength;
      layers.forEach((layer, i) => {
        const depth = [5, 14, 17][i];
        ctx.drawImage(layer, -pad - dx * depth, -pad - dy * depth * 0.38, width + pad * 2, height + pad * 2);
      });
      if (strength > 0.005) {
        const px = x * width,
          py = y * height;
        ctx.globalAlpha = strength;
        glow(ctx, px, py, 84, daylight ? "#ffbc584d" : "#ffd99455");
        // Constellation points react locally to the moving light.
        let previous: Point | undefined;
        for (let i = Math.floor((px - 115) / 24); i <= (px + 115) / 24; i++) {
          const ax = i * 24 + Math.sin(i * 67) * 10;
          const ay = 80 + Math.cos(i * 13.9) * 62;
          const pull = Math.max(0, 1 - Math.hypot(ax - px, ay - py) / 124);
          if (!pull) continue;
          const bx = ax + (px - ax) * pull * 0.55,
            by = ay + (py - ay) * pull * 0.55;
          ctx.globalAlpha = strength * Math.min(1, pull * 1.8);
          if (previous) {
            ctx.beginPath();
            ctx.moveTo(...previous);
            ctx.lineTo(bx, by);
            ctx.strokeStyle = daylight ? "#39679480" : "#ffffff99";
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
          dot(ctx, bx, by, 1 + pull * 1.7, daylight ? "#3f719c" : "#fff");
          glow(ctx, bx, by, 9, "#ffffffac");
          previous = [bx, by];
        }
        ctx.globalAlpha = 1;
      }
      if (strength !== Number(active) || (active && Math.abs(targetX - x) + Math.abs(targetY - y) > 0.0005)) {
        schedule();
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function reset() {
      const w = host.clientWidth,
        h = host.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const day = (shell.getAttribute("data-theme") === "dark") === contrast;
      const nextWidth = Math.round(w * dpr),
        nextHeight = Math.round(h * dpr);
      if (layers.length && canvas.width === nextWidth && canvas.height === nextHeight && day === daylight)
        return;
      daylight = day;
      width = (w * height) / h;
      const scale = nextHeight / height;
      canvas.width = nextWidth;
      canvas.height = nextHeight;
      ctx.setTransform(nextWidth / width, 0, 0, scale, 0, 0);
      layers = landscape(width, scale, daylight);
      schedule();
    }
    function move(event: PointerEvent) {
      if (reduced.matches) return;
      const bounds = host.getBoundingClientRect();
      targetX = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
      targetY = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
      if (!active) {
        x = targetX;
        y = targetY;
      }
      active = true;
      schedule();
    }
    function leave() {
      active = false;
      schedule();
    }
    const size = new ResizeObserver(reset);
    const theme = new MutationObserver(reset);
    size.observe(host);
    theme.observe(shell, { attributes: true, attributeFilter: ["data-theme"] });
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerdown", move);
    host.addEventListener("pointerleave", leave);
    host.addEventListener("pointercancel", leave);
    reduced.addEventListener("change", leave);
    reset();
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      theme.disconnect();
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerdown", move);
      host.removeEventListener("pointerleave", leave);
      host.removeEventListener("pointercancel", leave);
      reduced.removeEventListener("change", leave);
    };
  }, [contrast]);
  return <canvas className="s-landscape" ref={ref} aria-hidden="true" />;
}
