import { contourPoint, outlines } from "./contourGeometry";

// Reuse the same closed contour at different elevations on maps, pins and book covers.
const shapes = [
  "M-98 -12 C-93 -112 -43 -105 12 -82 S121 -10 95 39 S-6 108 -54 77 S-104 42 -98 -12Z",
  "M-96 24 C-105 -23 -67 -65 -25 -74 S42 -121 81 -62 S97 36 51 71 S-7 92 -46 76 S-92 59 -96 24Z",
  "M-82 -44 C-82 -92 -28 -97 16 -91 S87 -65 95 -4 S46 42 17 81 S-104 97 -91 31 Q-81 -14 -82 -44Z",
  "M-82 -68 C-48 -108 22 -95 60 -71 S88 7 76 48 S39 100 -5 94 S-66 61 -83 23 S-108 -38 -82 -68Z",
];

// Follow a single winding trail from the foothill to the center of the contour map.
function Ascent({ fraction, variant }: { fraction: number; variant: number }) {
  const count = Math.ceil(fraction * 64);
  const points = Array.from({ length: count + 1 }, (_, i) => {
    const progress = Math.min(i / 64, fraction);
    const angle = (0.72 - progress * 2.08) * Math.PI;
    return contourPoint(angle, variant, 1 - progress ** 2);
  });
  const [x, y] = points[count];
  return (
    <>
      {count > 0 && (
        <polyline
          points={points.map((p) => p.join(",")).join(" ")}
          vectorEffect="non-scaling-stroke"
          className="course-track"
        />
      )}
      <circle cx={x} cy={y} r={7} className="course-position" />
    </>
  );
}

export function Contours({
  variant = 0,
  total,
  done = 0,
  marker = false,
  summit = false,
  route = false,
  dot = false,
}: {
  variant?: number;
  total: number;
  done?: number;
  marker?: boolean;
  summit?: boolean;
  route?: boolean;
  /** A solid center, for small icons. */
  dot?: boolean;
}) {
  // Very long paths use a representative set of levels, keeping the count legible in the caption.
  const levels = Math.min(20, Math.max(1, total));
  const filled = !done
    ? 0
    : done === total
      ? levels
      : Math.min(levels - 1, Math.max(1, Math.round((levels * done) / total)));
  const scale = (i: number) => 1 - (i * 0.88) / levels;
  const point = done >= total ? 0 : scale(filled);
  const outline = (route || summit ? outlines : shapes)[variant % 4];
  const [x, y] = contourPoint(-1.22, variant);
  return (
    <svg
      viewBox="-110 -110 220 220"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="contours"
      data-variant={variant}
    >
      {Array.from({ length: levels }, (_, i) => (
        <path
          key={i}
          d={outline}
          transform={"scale(" + scale(i).toFixed(4) + ")"}
          style={
            i < filled
              ? {
                  fill:
                    "color-mix(in srgb,currentColor " +
                    Math.round(13 + (47 * i) / levels) +
                    "%,var(--surface))",
                }
              : undefined
          }
          vectorEffect="non-scaling-stroke"
          className={i < filled ? "climbed" : undefined}
        />
      ))}
      {dot && <circle cx="-3" cy="-3" r="20" style={{ fill: "currentColor", stroke: "none" }} />}
      {summit && <path d="M-6 5L0 -6L6 5Z" className="summit-marker" />}
      {marker && <circle cx={x * point} cy={y * point} r="7" className="climb-marker" />}
      {route && total > 0 && <Ascent fraction={done / total} variant={variant} />}
    </svg>
  );
}
