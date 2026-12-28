type Point = [number, number];
type Line = { points: Point[]; open: boolean; tone: number };

/** Distance between the grid cells that carry the waves. */
const cell = 12;
// Position, size, height, phase and tone of each hill, relative to the page.
const hills = [
  [0.62, 0.3, 0.17, 1, 0.6, 0],
  [0.88, 0.74, 0.15, 0.95, 2.1, 1],
  [0.3, 0.78, 0.16, 0.9, 4.2, 2],
  [0.1, 0.18, 0.13, 0.75, 5.1, 0],
  [0.98, 0.08, 0.12, 0.7, 1.3, 2],
  [0.55, 0.98, 0.1, 0.6, 3.1, 1],
];
const levels = Array.from({ length: 12 }, (_, i) => 0.04 + i * 0.085);
// Teal, orange and violet hills, and blue for the ground between them.
const light = {
  rest: "rgba(140,152,170,0.15)",
  tones: ["10,122,106", "217,96,30", "85,70,214", "70,110,175"],
};
const dark = {
  rest: "rgba(150,166,190,0.06)",
  tones: ["92,190,172", "255,150,96", "170,158,255", "120,165,215"],
};
/** How long the lines stay lit after the pointer stops. */
const linger = 900;

/** Trace each level into whole lines, so they can bend smoothly. */
function trace(width: number, height: number, columns: number, rows: number) {
  const size = Math.sqrt(width * height);
  const centers = hills.map(([x, y, s, h, phase, tone]) => ({
    x: x * width,
    y: y * height,
    s: s * size,
    h,
    phase,
    tone,
  }));
  const values = new Float32Array(columns * rows);
  for (let i = 0; i < values.length; i++) {
    const x = ((i % columns) - 2) * cell,
      y = (Math.floor(i / columns) - 2) * cell;
    let z =
      0.1 *
      Math.sin(x / (size * 0.16) + 1.3 * Math.sin(y / (size * 0.2))) *
      Math.cos(y / (size * 0.14) - x / (size * 0.35));
    for (const c of centers) {
      const dx = x - c.x,
        dy = y - c.y,
        angle = Math.atan2(dy, dx);
      const r =
        c.s *
        (1 +
          0.16 * Math.sin(2 * angle + c.phase) +
          0.1 * Math.sin(3 * angle + 2 * c.phase) +
          0.05 * Math.sin(5 * angle + c.phase));
      z += c.h * Math.exp(-(dx * dx + dy * dy) / (2 * r * r));
    }
    values[i] = z;
  }
  const lines: Line[] = [];
  for (const level of levels) {
    // Points sit on cell edges. An even key is a horizontal edge, an odd one is vertical.
    const points = new Map<number, Point>();
    const links = new Map<number, number[]>();
    const link = (a: number, b: number) => {
      links.set(a, [...(links.get(a) ?? []), b]);
      links.set(b, [...(links.get(b) ?? []), a]);
    };
    for (let j = 0; j < rows - 1; j++)
      for (let i = 0; i < columns - 1; i++) {
        const k = j * columns + i;
        const a = values[k],
          b = values[k + 1],
          c = values[k + columns + 1],
          d = values[k + columns];
        const x = (i - 2) * cell,
          y = (j - 2) * cell;
        const cut = (from: number, to: number) => (cell * (level - from)) / (to - from);
        const edges: number[] = [];
        const add = (key: number, point: Point) => {
          points.set(key, point);
          edges.push(key);
        };
        if (a < level !== b < level) add(k * 2, [x + cut(a, b), y]);
        if (b < level !== c < level) add(k * 2 + 3, [x + cell, y + cut(b, c)]);
        if (d < level !== c < level) add((k + columns) * 2, [x + cut(d, c), y + cell]);
        if (a < level !== d < level) add(k * 2 + 1, [x, y + cut(a, d)]);
        for (let e = 0; e + 1 < edges.length; e += 2) link(edges[e], edges[e + 1]);
      }
    const seen = new Set<number>();
    const ends = [...links.keys()].filter((key) => links.get(key)!.length === 1);
    for (const start of [...ends, ...links.keys()]) {
      if (seen.has(start)) continue;
      const line: Point[] = [];
      for (let key: number | undefined = start; key !== undefined; ) {
        seen.add(key);
        line.push(points.get(key)!);
        key = links.get(key)!.find((next) => !seen.has(next));
      }
      if (line.length < 7) continue;
      const open = links.get(start)!.length === 1;
      let tone = 3;
      if (!open) {
        const x = line.reduce((sum, p) => sum + p[0], 0) / line.length;
        const y = line.reduce((sum, p) => sum + p[1], 0) / line.length;
        const distance = (c: (typeof centers)[number]) => Math.hypot(x - c.x, y - c.y);
        const nearest = centers.reduce((best, c) => (distance(c) < distance(best) ? c : best));
        if (distance(nearest) < nearest.s * 0.6) tone = nearest.tone;
      }
      lines.push({ points: line, open, tone });
    }
  }
  return lines;
}

function stroke(path: Path2D, points: Point[], open: boolean) {
  const n = points.length;
  const middle = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  path.moveTo(...(open ? points[0] : middle(points[n - 1], points[0])));
  for (let i = open ? 1 : 0; i < (open ? n - 1 : n); i++)
    path.quadraticCurveTo(...points[i], ...middle(points[i], points[(i + 1) % n]));
  if (open) path.lineTo(...points[n - 1]);
}

/**
 * A faint gray contour map. Where the pointer passes, the lines ripple like water and take on colour,
 * then settle back. Nothing runs while it is still. Returns the cleanup.
 */
export function waterMap(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const night = window.matchMedia("(prefers-color-scheme: dark)");
  let width = 0,
    height = 0,
    columns = 0,
    rows = 0,
    frame = 0,
    glow = 0,
    litUntil = 0;
  let lines: Line[] = [];
  // The height and speed of the water, and how far the pointer has dragged it.
  let u = new Float32Array(),
    v = u,
    dragX = u,
    dragY = u;
  let last: Point | null = null;
  let target: Point = [0, 0],
    spot: Point = [0, 0];

  function resize() {
    if (canvas.offsetWidth === width && canvas.offsetHeight === height) return;
    width = canvas.offsetWidth;
    height = canvas.offsetHeight;
    if (!width || !height) return;
    columns = Math.ceil(width / cell) + 5;
    rows = Math.ceil(height / cell) + 5;
    [u, v, dragX, dragY] = Array.from({ length: 4 }, () => new Float32Array(columns * rows));
    lines = trace(width, height, columns, rows);
    draw();
  }

  function bend([x, y]: Point): Point {
    const a = x / cell + 2,
      b = y / cell + 2;
    const i = Math.max(1, Math.min(columns - 3, Math.floor(a))),
      j = Math.max(1, Math.min(rows - 3, Math.floor(b)));
    const s = Math.min(1, Math.max(0, a - i)),
      t = Math.min(1, Math.max(0, b - j)),
      k = j * columns + i;
    const at = (field: Float32Array, o = 0) =>
      (field[k + o] * (1 - s) + field[k + o + 1] * s) * (1 - t) +
      (field[k + o + columns] * (1 - s) + field[k + o + columns + 1] * s) * t;
    const limit = (z: number) => 14 * Math.tanh(z / 14);
    return [
      x + limit(at(dragX) + (at(u, 1) - at(u, -1)) * 8),
      y + limit(at(dragY) + (at(u, columns) - at(u, -columns)) * 8),
    ];
  }

  function draw() {
    if (!ctx || !lines.length) return;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(width * scale),
      h = Math.round(height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const { rest, tones } = night.matches ? dark : light;
    const paths = tones.map(() => new Path2D());
    for (const { points, open, tone } of lines)
      stroke(paths[tone], frame || glow ? points.map(bend) : points, open);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = rest;
    for (const path of paths) ctx.stroke(path);
    if (glow < 0.01) return;
    const reach = Math.max(200, Math.min(width, height) * 0.34);
    ctx.lineWidth = 1.5;
    paths.forEach((path, i) => {
      const colour = ctx.createRadialGradient(...spot, 0, ...spot, reach);
      colour.addColorStop(0, `rgba(${tones[i]},${(night.matches ? 0.6 : 0.8) * glow})`);
      colour.addColorStop(0.45, `rgba(${tones[i]},${(night.matches ? 0.35 : 0.5) * glow})`);
      colour.addColorStop(1, `rgba(${tones[i]},0)`);
      ctx.strokeStyle = colour;
      ctx.stroke(path);
    });
  }

  function push(x: number, y: number, power: number, spread: number, px = 0, py = 0) {
    const ci = x / cell + 2,
      cj = y / cell + 2,
      reach = Math.ceil(spread * 2.4);
    for (let j = Math.max(1, Math.floor(cj - reach)); j < Math.min(rows - 1, cj + reach); j++)
      for (let i = Math.max(1, Math.floor(ci - reach)); i < Math.min(columns - 1, ci + reach); i++) {
        const g = Math.exp(-((i - ci) ** 2 + (j - cj) ** 2) / (2 * spread * spread)),
          k = j * columns + i;
        v[k] -= power * g * 0.35;
        dragX[k] += px * g;
        dragY[k] += py * g;
      }
  }

  /** Move the water one frame. Returns how much it still moves. */
  function flow() {
    let energy = 0;
    const around = (field: Float32Array, k: number) =>
      field[k - 1] + field[k + 1] + field[k - columns] + field[k + columns];
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 1; j < rows - 1; j++)
        for (let k = j * columns + 1; k < (j + 1) * columns - 1; k++)
          v[k] = (v[k] + (around(u, k) * 0.25 - u[k]) * 0.42) * 0.986;
      for (let k = 0; k < u.length; k++) u[k] = (u[k] + v[k]) * 0.998;
    }
    for (let j = 1; j < rows - 1; j++)
      for (let k = j * columns + 1; k < (j + 1) * columns - 1; k++) {
        dragX[k] = (dragX[k] * 0.8 + around(dragX, k) * 0.05) * 0.955;
        dragY[k] = (dragY[k] * 0.8 + around(dragY, k) * 0.05) * 0.955;
        energy = Math.max(energy, Math.abs(u[k]), Math.abs(dragX[k]) * 0.1, Math.abs(dragY[k]) * 0.1);
      }
    return energy;
  }

  function tick(now: number) {
    const energy = flow();
    const lit = now < litUntil;
    glow += ((lit ? 1 : 0) - glow) * (lit ? 0.12 : 0.045);
    spot = [spot[0] + (target[0] - spot[0]) * 0.18, spot[1] + (target[1] - spot[1]) * 0.18];
    if (!lit && glow < 0.01 && energy < 0.012) {
      for (const field of [u, v, dragX, dragY]) field.fill(0);
      glow = frame = 0;
    } else frame = requestAnimationFrame(tick);
    draw();
  }

  function wake(point: Point) {
    target = point;
    if (glow < 0.05) spot = point;
    litUntil = performance.now() + linger;
    if (!frame) frame = requestAnimationFrame(tick);
  }

  /** The place on the map, or null where the page itself is being used. */
  function place(event: PointerEvent, used: string): Point | null {
    if (still.matches || !width || (event.target instanceof Element && event.target.closest(used)))
      return null;
    const box = canvas.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  }

  function move(event: PointerEvent) {
    const from = last;
    last = place(event, ".public-card, .public-window, .public-steps, .public-bar, .public-veil");
    if (!from || !last) return;
    const dx = last[0] - from[0],
      dy = last[1] - from[1],
      distance = Math.hypot(dx, dy);
    if (distance < 1) return;
    const n = Math.min(12, Math.ceil(distance / 18));
    const power = (0.5 + Math.min(1, distance / 45) * 1.5) / Math.sqrt(n);
    for (let i = 1; i <= n; i++)
      push(from[0] + (dx * i) / n, from[1] + (dy * i) / n, power, 3, (dx / n) * 0.2, (dy / n) * 0.2);
    wake(last);
  }

  // A phone has no pointer to pass over the map, so any tap outside the form lights it.
  function tap(event: PointerEvent) {
    last = null;
    if (event.pointerType === "mouse") return;
    const point = place(event, ".public-account, .public-veil, .public-window, .public-bar");
    if (!point) return;
    push(...point, 4.2, 3.4);
    wake(point);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  night.addEventListener("change", draw);
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerdown", tap, { passive: true });
  return () => {
    observer.disconnect();
    night.removeEventListener("change", draw);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerdown", tap);
    cancelAnimationFrame(frame);
  };
}
