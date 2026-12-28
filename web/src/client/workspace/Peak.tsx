import { peakPoint, peakShapes } from "./peakShape";

/** A path seen from above: one ring for each topic, filled from the foot up as topics are done. */
export function Peak({
  shape,
  total,
  done,
  marker,
}: {
  shape: number;
  total: number;
  done: number;
  marker: boolean;
}) {
  const { seed, left, top, width, height, outline } = peakShapes[shape];
  // Long paths use a representative number of rings. The caption keeps the real count.
  const rings = Math.min(14, total);
  const climbed = !done
    ? 0
    : done >= total
      ? rings
      : Math.min(rings - 1, Math.max(1, Math.round((rings * done) / total)));
  const depth = rings < 4 ? 0.9 : 0.86;
  const [x, y] = peakPoint(5.3, seed, climbed === rings ? 0 : 1 - (Math.max(0, climbed - 1) / rings) * depth);
  return (
    <svg
      viewBox={[left, top, width, height].join(" ")}
      style={{ aspectRatio: width / height, "--wide": width / 100 } as React.CSSProperties}
      data-shape={shape}
      data-new={!total}
      aria-hidden="true"
    >
      {!total && (
        <>
          <path d={outline} />
          <path d="M-17 0H17M0 -17V17" className="peak-plus" />
        </>
      )}
      {Array.from({ length: rings }, (_, i) => (
        <path
          key={i}
          d={outline}
          transform={"scale(" + (1 - (i / rings) * depth).toFixed(4) + ")"}
          className={i < climbed ? "climbed" : undefined}
          style={
            i < climbed
              ? {
                  fill: `color-mix(in srgb, var(--peak) ${Math.round(45 + (45 * i) / rings)}%, var(--surface))`,
                }
              : undefined
          }
        />
      ))}
      {marker && total > 0 && <circle cx={x} cy={y} r="8" />}
    </svg>
  );
}
