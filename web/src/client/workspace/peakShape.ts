// The peaks and the lines around them share these outlines, so the terrain follows each peak.
export const flatten = 0.8;
export const seeds = [1.9, 0.4, 5.2, 3.4, 4.4, 1.2];

export function reach(angle: number, seed: number) {
  return (
    1 +
    0.15 * Math.sin(2 * angle + seed) +
    0.08 * Math.sin(3 * angle + 2 * seed) +
    0.03 * Math.sin(5 * angle + seed)
  );
}

export function peakPoint(angle: number, seed: number, scale = 1) {
  const r = 100 * reach(angle, seed) * scale;
  return [Number((r * Math.cos(angle)).toFixed(1)), Number((r * flatten * Math.sin(angle)).toFixed(1))];
}

const around = Array.from({ length: 90 }, (_, i) => (i * Math.PI) / 45);

export const peakShapes = seeds.map((seed) => {
  const points = around.map((angle) => peakPoint(angle, seed));
  const xs = points.map(([x]) => x),
    ys = points.map(([, y]) => y);
  const left = Math.min(...xs),
    top = Math.min(...ys);
  return {
    seed,
    left,
    top,
    width: Number((Math.max(...xs) - left).toFixed(1)),
    height: Number((Math.max(...ys) - top).toFixed(1)),
    outline: "M" + points.map((point) => point.join(" ")).join("L") + "Z",
  };
});
