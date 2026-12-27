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
function landscape(width: number, scale: number, night: boolean) {
  let seed = 193;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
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

  function ridge(a: Point, b: Point, roughness: number, depth: number): Point[] {
    if (!depth) return [a];
    const mid: Point = [
      (a[0] + b[0]) / 2 + (random() - 0.5) * roughness * 0.5,
      (a[1] + b[1]) / 2 + (random() - 0.5) * roughness,
    ];
    return [...ridge(a, mid, roughness * 0.58, depth - 1), ...ridge(mid, b, roughness * 0.58, depth - 1)];
  }

  function hills(ctx: Brush, color: string, anchors: Point[], detail: number) {
    const points = anchors.flatMap(([x, y], i) => {
      if (!i) return [];
      const [prevX, prevY] = anchors[i - 1];
      return ridge([prevX, prevY], [x, y], detail, 6);
    });
    shape(ctx, color, [...points, [width + pad, height + pad], [-pad, height + pad]]);
  }

  const sky = layer((ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 122);
    gradient.addColorStop(0, night ? "#17244b" : "#92b8eb");
    gradient.addColorStop(0.55, night ? "#515790" : "#f4d2c7");
    gradient.addColorStop(1, night ? "#c48ba0" : "#ffdaac");
    ctx.fillStyle = gradient;
    ctx.fillRect(-pad, -pad, width + pad * 2, height + pad * 2);
    const sun = width * 0.64;
    glow(ctx, sun, 57, 147, night ? "#aa9cff70" : "#ffca76be");
    glow(ctx, sun, 57, 50, night ? "#dce9ff88" : "#fff3aad4");
    dot(ctx, sun, 57, 19, night ? "#eef3ff" : "#fffbe1");
    for (let i = 0; i < width / 7; i++) {
      const x = random() * width;
      const y = random() * 85;
      if (night) {
        const r = 0.2 + random() ** 3;
        dot(ctx, x, y, r, "#effaffb0");
        if (r > 1) glow(ctx, x, y, 6, "#bedbff7a");
      } else {
        const length = 6 + random() * 80;
        shape(ctx, "#fffbf41c", [
          [x, y],
          [x + length * 0.68, y - 2],
          [x + length, y - 1],
          [x + length * 0.8, y + 1],
        ]);
      }
    }
    hills(
      ctx,
      night ? "#55578a" : "#bbaec9",
      [
        [-pad, 92],
        [width * 0.36, 69],
        [width * 0.43, 93],
        [width * 0.52, 47],
        [width * 0.61, 94],
        [width * 0.69, 71],
        [width * 0.74, 76],
        [width * 0.86, 50],
        [width * 0.94, 68],
        [width + pad, 39],
      ],
      24,
    );
  });

  const peaks = layer((ctx) => {
    function summit(x: number, y: number, span: number) {
      const top: Point = [x, y];
      const base = y + 105;
      const center = ridge(top, [x + span * 0.12, base], 24, 6);
      for (const side of [-1, 1]) {
        const sunlit = side === -1;
        const edge = ridge(top, [x + side * span, base], 21, 6);
        const rock = night ? (sunlit ? "#59659c" : "#303f6e") : sunlit ? "#a991a7" : "#5c70a1";
        const ice = night ? (sunlit ? "#c6d6ff" : "#899ada") : sunlit ? "#fff3de" : "#c2cfef";
        ctx.save();
        shape(ctx, rock, [...edge, ...center.slice().reverse()]);
        ctx.clip();
        // Broken ribbons of snow follow the individual folds of each face.
        for (let i = 0; i < 54; i += 2) {
          const [sx, sy] = edge[i];
          const [cx, cy] = center[i];
          const depth = 1 - i / 54;
          shape(ctx, sunlit ? "#ffded245" : "#151b4459", [
            [sx, sy],
            edge[Math.min(63, i + 6)],
            [cx + side * span * random() * 0.62, cy + random() * 65],
          ]);
          if (i > 28 && random() > 0.25) continue;
          const extent = Math.min(1, depth * (0.45 + random() * 0.85));
          const tip: Point = [sx + (cx - sx) * extent, sy + random() * depth * 46 + 2];
          shape(ctx, ice, [edge[i], edge[i + 1], ...ridge(edge[i + 2], tip, 4, 3), tip]);
        }
        ctx.restore();
      }
    }
    const span = Math.min(205, width * 0.19);
    summit(width * 0.47, 62, span * 0.84);
    summit(width * 0.57, 83, span * 0.9);
    summit(width * 0.94, 44, span * 0.78);
    summit(width * 0.735, 53, span * 0.65);
    summit(width * 0.814, 22, span);
    hills(
      ctx,
      night ? "#323e70" : "#7986b8",
      [
        [-pad, 98],
        [width * 0.34, 61],
        [width * 0.48, 110],
        [width * 0.55, 86],
        [width * 0.67, 124],
        [width * 0.8, 87],
        [width * 0.86, 103],
        [width * 0.98, 67],
        [width + pad, 82],
      ],
      17,
    );
    const mist = ctx.createLinearGradient(0, 84, 0, 148);
    mist.addColorStop(0, "#c1cfff00");
    mist.addColorStop(1, night ? "#858ad9ad" : "#ffe5dacc");
    ctx.fillStyle = mist;
    ctx.fillRect(-pad, 84, width + 2 * pad, 108);
  });

  const forest = layer((ctx) => {
    const shade = night ? "#141f40" : "#384d7a";
    hills(
      ctx,
      night ? "#242e53" : "#526791",
      [
        [-pad, 111],
        [width * 0.45, 117],
        [width * 0.53, 136],
        [width * 0.58, 114],
        [width * 0.72, 153],
        [width * 0.81, 137],
        [width + pad, 65],
      ],
      14,
    );
    const crest = width * 0.872;
    hills(
      ctx,
      shade,
      [
        [-pad, 104],
        [width * 0.4, 109],
        [width * 0.62, 186],
        [crest - 42, 137],
        [crest - 11, 114],
        [crest + 10, 114],
        [width * 0.926, 130],
        [width + pad, 89],
      ],
      8,
    );
    function pine(x: number, size: number) {
      const y = 144 - ((x - width * 0.926) / (width * 0.074 + pad)) * 41;
      ctx.fillStyle = shade;
      ctx.fillRect(x - 1, y - size, 2, size + 5);
      for (let j = 0; j < 8; j++) {
        const w = size * (0.04 + j * 0.018);
        const tip = y - size + j * size * 0.1;
        shape(ctx, shade, [
          [x, tip],
          [x + w, tip + size * 0.26],
          [x + w * 0.48, tip + size * 0.23],
          [x, tip + size * 0.29],
          [x - w * 0.72, tip + size * 0.21],
          [x - w, tip + size * 0.24],
        ]);
      }
    }
    for (let x = width * 0.924; x < width + pad; x += 3) pine(x, 12 + random() * 28);
    pine(width * 0.945, 52);
    pine(width * 0.968, 82);
    pine(width * 0.998, 64);
    ctx.fillStyle = night ? "#dce4ff" : "#233866";
    ctx.fillRect(crest, 89, 1.4, 28);
    shape(ctx, "#ff7657", [
      [crest + 1, 89],
      [crest + 18, 94],
      [crest + 1, 99],
    ]);
  });
  return [sky, peaks, forest];
}

export function MountainScene() {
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
      night = false,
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
        const depth = [5, 16, 36][i];
        ctx.drawImage(layer, -pad - dx * depth, -pad - dy * depth * 0.38, width + pad * 2, height + pad * 2);
      });
      if (strength > 0.005) {
        const px = x * width,
          py = y * height;
        ctx.globalAlpha = strength;
        glow(ctx, px, py, 95, night ? "#a4dbff85" : "#fff3adbc");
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
            ctx.strokeStyle = "#ffffff99";
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
          dot(ctx, bx, by, 1 + pull * 1.7, "#fff");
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
      const dark = shell.getAttribute("data-theme") === "dark";
      const nextWidth = Math.round(w * dpr),
        nextHeight = Math.round(h * dpr);
      if (layers.length && canvas.width === nextWidth && canvas.height === nextHeight && dark === night)
        return;
      night = dark;
      width = (w * height) / h;
      const scale = nextHeight / height;
      canvas.width = nextWidth;
      canvas.height = nextHeight;
      ctx.setTransform(nextWidth / width, 0, 0, scale, 0, 0);
      layers = landscape(width, scale, night);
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
  }, []);
  return <canvas className="s-landscape" ref={ref} aria-hidden="true" />;
}
