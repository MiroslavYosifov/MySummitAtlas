// The SVG peaks and the surrounding terrain use the same radial profiles.
export function radius(angle: number, variant: number) {
  const phase = variant * 1.65;
  return (
    0.78 +
    0.095 * Math.sin(angle + phase + 0.8) +
    0.105 * Math.cos(3 * angle + phase + 0.45) +
    0.09 * Math.sin(2 * angle - phase) +
    0.022 * Math.cos(5 * angle - phase)
  );
}

export function contourPoint(angle: number, variant: number, scale = 1) {
  const r = 110 * radius(angle, variant) * scale;
  return [Number((Math.cos(angle) * r).toFixed(2)), Number((Math.sin(angle) * r).toFixed(2))];
}

export const outlines = Array.from(
  { length: 4 },
  (_, variant) =>
    "M" +
    Array.from({ length: 96 }, (_, i) => contourPoint((i * Math.PI) / 48, variant).join(",")).join("L") +
    "Z",
);
