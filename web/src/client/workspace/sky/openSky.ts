import { cloud, random, type Scene, type SceneOptions } from "./textures";

/** x, y: home. dx, dy: how far it is pushed. vx, vy: speed. */
type Body = { x: number; y: number; dx: number; dy: number; vx: number; vy: number; phase: number };
type Puff = Body & { row: number; image: number; flip: number; r: number };
type Star = Body & { r: number; link: boolean; teal: boolean };
const still = { dx: 0, dy: 0, vx: 0, vy: 0 };
/** The scene was drawn for this height. Taller cards get more sky above the clouds. */
const base = 287;

function clouds(W: number, H: number) {
  const list: Puff[] = [];
  let n = 0;
  for (let row = 0; row < 4; row++)
    for (let x = -50; x < W + 60; x += 19 + row * 6) {
      n++;
      const u = x / W + row * 0.19;
      const swell = Math.sin(u * 7.5 + 0.6) * 0.6 + Math.sin(u * 17 + 2.1) * 0.42 + (x / W) * 0.6;
      if (swell + random(n + 200) * 0.5 < -0.12 - row * 0.22) continue;
      list.push({
        ...still,
        row,
        image: n % 7,
        flip: random(n + 31) > 0.5 ? -1 : 1,
        r: 20 + row * 8 + random(n) * (15 + row * 5) + swell * 8,
        x: x + (random(n + 90) - 0.5) * 22,
        y: H - base + 184 + row * 34 - swell * (36 - row * 3) + (random(n + 50) - 0.5) * 24,
        phase: random(n + 7) * 6.28,
      });
    }
  return list.sort((a, b) => a.row - b.row || a.y - b.y);
}

function stars(W: number, H: number, [quietX, quietY]: [number, number]) {
  const list: Star[] = [];
  const scale = H / base;
  for (let i = 0; i < 520; i++) {
    const x = random(i) * (W + 60) - 30;
    const spread = random(i + 900) + random(i + 1800) + random(i + 2700) - 1.5;
    const y = (i % 4 ? 236 - (x / W) * 92 + spread * 74 : random(i + 3600) * base) * scale;
    if (x < quietX && y < quietY) continue;
    const size = random(i + 4500);
    list.push({
      ...still,
      r: size > 0.955 ? 2 : size > 0.8 ? 1.3 : 0.55 + size * 0.5,
      x,
      y,
      phase: random(i + 70) * 6.28,
      link: size > 0.72,
      teal: i % 9 === 0,
    });
  }
  return list;
}

/** Clouds that part around the pointer. At night, stars that swirl and join into constellations. */
export function openSkyScene({ brush: g, width: W, height: H, dark, quiet }: SceneOptions): Scene {
  const puffs = dark ? [] : clouds(W, H),
    dots = dark ? stars(W, H, quiet) : [];
  const items: Body[] = dark ? dots : puffs;
  let time = 0,
    over = false,
    pointer = [0, 0];

  function push(q: Body) {
    const reach = dark ? 120 : 140,
      x = q.x - pointer[0],
      y = q.y - pointer[1],
      d = Math.hypot(x, y) || 1;
    if (!over || d > reach) return [0, 0];
    const k = (1 - d / reach) ** 2;
    return dark
      ? [((x * 26 - y * 54) / d) * k, ((y * 26 + x * 54) / d) * k]
      : [(x / d) * 105 * k, (y / d) * (y < 0 ? 50 : 80) * k];
  }

  function drawClouds() {
    g.globalAlpha = 1;
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#a9d3f2");
    sky.addColorStop(0.65, "#d3eafa");
    sky.addColorStop(1, "#e6f3fc");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    const top = H - base + 110;
    const haze = g.createLinearGradient(0, top, 0, H);
    haze.addColorStop(0, "rgba(205,230,248,0)");
    haze.addColorStop(1, "rgba(196,224,245,0.42)");
    let row = 0;
    for (const q of puffs) {
      if (q.row !== row) {
        row = q.row;
        g.globalAlpha = 1;
        g.fillStyle = haze;
        g.fillRect(0, top, W, H - top);
      }
      const s = q.r * 1.45;
      g.globalAlpha = 0.7 + q.row * 0.09;
      g.save();
      g.translate(q.x + q.dx, q.y + q.dy);
      g.scale(q.flip, 1);
      g.drawImage(cloud(q.image), -s, -s * 0.9, s * 2, s * 1.8);
      g.restore();
    }
  }

  function drawStars() {
    g.globalAlpha = 1;
    g.fillStyle = "#0a0e1a";
    g.fillRect(0, 0, W, H);
    const near: [number, number][] = [];
    for (const q of dots) {
      const x = q.x + q.dx,
        y = q.y + q.dy;
      if (over && q.link && Math.hypot(x - pointer[0], y - pointer[1]) < 95) near.push([x, y]);
      g.globalAlpha = Math.min(1, 0.45 + q.r * 0.28 + Math.sin(time * 1.5 + q.phase) * 0.12);
      g.fillStyle = q.teal ? "#7fe3cf" : "#ffffff";
      g.beginPath();
      g.arc(x, y, q.r, 0, 7);
      g.fill();
    }
    g.lineWidth = 0.8;
    g.strokeStyle = "#a9c9e8";
    near.forEach((a, i) => {
      for (const b of near.slice(i + 1)) {
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (d >= 42) continue;
        g.globalAlpha = (1 - d / 42) * 0.7;
        g.beginPath();
        g.moveTo(...a);
        g.lineTo(...b);
        g.stroke();
      }
    });
  }

  return {
    move(x, y) {
      over = true;
      pointer = [x, y];
    },
    leave() {
      over = false;
    },
    step(seconds) {
      const stiffness = dark ? 34 : 26,
        drag = dark ? 6.5 : 6,
        sway = Number(over);
      let energy = 0;
      time += seconds;
      for (const q of items) {
        const [x, y] = push(q);
        q.vx += ((x + Math.sin(time * 0.8 + q.phase) * 2.2 * sway - q.dx) * stiffness - q.vx * drag) * seconds;
        q.vy += ((y + Math.cos(time * 0.7 + q.phase) * 1.8 * sway - q.dy) * stiffness - q.vy * drag) * seconds;
        q.dx += q.vx * seconds;
        q.dy += q.vy * seconds;
        energy = Math.max(energy, Math.abs(q.dx) + Math.abs(q.dy) + Math.abs(q.vx) + Math.abs(q.vy));
      }
      return over || energy > 0.15;
    },
    settle() {
      for (const q of items) [q.dx, q.dy] = push(q);
    },
    draw: dark ? drawStars : drawClouds,
  };
}
