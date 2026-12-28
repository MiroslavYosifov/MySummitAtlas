export type Brush = CanvasRenderingContext2D;

/** A painted scene. Positions are in CSS pixels of the canvas. */
export type Scene = {
  move: (x: number, y: number) => void;
  leave: () => void;
  /** Moves time forward. Returns false once everything has settled. */
  step: (seconds: number) => boolean;
  /** Jumps to the resting state for people who prefer reduced motion. */
  settle: () => void;
  draw: () => void;
};

export type SceneOptions = {
  brush: Brush;
  width: number;
  height: number;
  dark: boolean;
  /** Width and height of the corner that holds text, kept free of stars. */
  quiet: [number, number];
};

/** A fixed random number between 0 and 1, so the scene looks the same on every visit. */
export const random = (i: number) => {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

function texture(size: number, shade: (x: number, y: number, r: number) => [number, number, number, number]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const brush = canvas.getContext("2d");
  if (!brush) return canvas;
  const image = brush.createImageData(size, size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size) * 2 - 1,
        y = ((j + 0.5) / size) * 2 - 1,
        r = Math.hypot(x, y);
      if (r <= 1) image.data.set(shade(x, y, r), (j * size + i) * 4);
    }
  brush.putImageData(image, 0, 0);
  return canvas;
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** One soft puff of cloud, lit from the upper right. */
function puff(seed: number) {
  // Every noise lookup lands on this grid, so its random values are worked out once.
  const side = 192,
    offset = 64;
  const grid = new Float32Array(side * side);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const v = Math.sin((x - offset) * 127.1 + (y - offset) * 311.7 + seed * 74.7) * 43758.5453;
      grid[y * side + x] = v - Math.floor(v);
    }
  const noise = (x: number, y: number) => {
    const X = Math.floor(x),
      Y = Math.floor(y);
    let a = x - X,
      b = y - Y;
    a = a * a * (3 - 2 * a);
    b = b * b * (3 - 2 * b);
    const k = (Y + offset) * side + X + offset;
    return (grid[k] * (1 - a) + grid[k + 1] * a) * (1 - b) + (grid[k + side] * (1 - a) + grid[k + side + 1] * a) * b;
  };
  const billow = (x: number, y: number) => {
    let v = 0,
      strength = 0.5,
      X = x * 2.1,
      Y = y * 2.1;
    for (let octave = 0; octave < 5; octave++) {
      v += strength * (1 - Math.abs(noise(X + 40, Y + 40) * 1.6 - 0.8));
      strength *= 0.48;
      [X, Y] = [X * 1.62 - Y * 1.21, X * 1.21 + Y * 1.62];
    }
    return v;
  };
  return texture(128, (x, y, r) => {
    const b = billow(x, y);
    const body = 1 - r + (b - 0.62) * 0.95;
    const light = Math.max(0, Math.min(1, 0.6 + x * 0.16 - y * 0.62 + (b - billow(x + 0.05, y - 0.07)) * 1.1));
    return [
      158 + 97 * light,
      192 + 63 * light,
      221 + 34 * light,
      255 * smooth(0.1, 0.5, body) * smooth(1, 0.86, r) * 0.95,
    ];
  });
}

const puffs: HTMLCanvasElement[] = [];
/** Both home cards share the same clouds. */
export const cloud = (i: number) => (puffs[i] ??= puff(i));

let face: HTMLCanvasElement | undefined;
/** The moon: soft dark seas, shaded towards the edge. */
export function moon() {
  const seas = [
    [-0.35, -0.3, 0.34],
    [0.12, -0.42, 0.24],
    [-0.42, 0.18, 0.3],
    [0.38, -0.08, 0.2],
    [0.05, 0.12, 0.17],
    [-0.05, 0.6, 0.12],
  ];
  return (face ??= texture(96, (x, y, r) => {
    const wobble =
      Math.sin(x * 9 + y * 5) * 0.05 + Math.sin(y * 13 - x * 7) * 0.035 + Math.sin(x * 23 + y * 19) * 0.02;
    const sea = Math.max(
      ...seas.map(([sx, sy, size]) =>
        Math.min(1, Math.max(0, (size - Math.hypot(x - sx, y - sy) - wobble) / 0.16)),
      ),
    );
    const v = (1 - sea * 0.2) * (0.84 + 0.16 * Math.sqrt(1 - r * r)) + wobble * 0.25;
    return [240 * v, 243 * v, 250 * v, 255 * Math.min(1, (1 - r) * 32)];
  }));
}
