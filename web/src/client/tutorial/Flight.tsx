/** The ship on its way from Earth to Mars. `value` goes from 0 to 1. */
export function Flight({ value }: { value: number }) {
  const x = 10 + 100 * value;
  const y = 21 - 44 * value * (1 - value);
  const angle = (Math.atan2(-44 * (1 - 2 * value), 100) * 180) / Math.PI;
  return (
    <svg className="tour-flight" viewBox="0 0 120 30" aria-hidden="true">
      <path d="M10 21Q60 -1 110 21" />
      <circle className="tour-earth" cx="10" cy="21" r="6" />
      <circle className="tour-mars" cx="110" cy="21" r="5" />
      <g style={{ transform: `translate(${x}px, ${y}px) rotate(${angle}deg)` }}>
        <path className="tour-ship" d="M7 0L-5 -4.5L-2.5 0L-5 4.5Z" />
      </g>
    </svg>
  );
}

const stars = Array.from({ length: 70 }, (_, i) => [(i * 137.5) % 800, (i * 71.3) % 360, 0.6 + (i % 4) * 0.35]);
const rings = [1, 1.45, 1.95, 2.5, 3.1];

/** Earth, Mars and the path between them, drawn with the contour lines of the atlas. */
export function SpaceScene({ arrived = false }: { arrived?: boolean }) {
  const contours = (x: number, y: number, r: number) =>
    rings.map((n) => (
      <path
        key={n}
        transform={`translate(${x} ${y}) scale(${n * r})`}
        d="M-1 .1C-1.04 -.6 -.5 -1.02 .05 -.98S1.05 -.5 1 .1S.5 1.03 -.1 .99S-.97 .7 -1 .1Z"
        vectorEffect="non-scaling-stroke"
        opacity={0.5 - n * 0.13}
      />
    ));
  return (
    <svg className="tour-scene" data-arrived={arrived} viewBox="0 0 800 360" aria-hidden="true">
      <defs>
        <radialGradient id="tour-earth" cx=".35" cy=".3">
          <stop stopColor="#a9d4ff" />
          <stop offset="1" stopColor="#2c62c9" />
        </radialGradient>
        <radialGradient id="tour-mars" cx=".35" cy=".3">
          <stop stopColor="#ffb68a" />
          <stop offset="1" stopColor="#b4451d" />
        </radialGradient>
      </defs>
      {stars.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={0.25 + (i % 5) * 0.12} />
      ))}
      <g className="tour-contours">
        {contours(150, 235, 46)}
        {contours(655, 120, 34)}
      </g>
      <path className="tour-path" d="M150 235C290 40 500 20 655 120" />
      <circle cx="150" cy="235" r="46" fill="url(#tour-earth)" />
      <circle cx="655" cy="120" r="34" fill="url(#tour-mars)" />
      <path className="tour-ship tour-traveller" d="M13 0L-9 -8L-4 0L-9 8Z" />
    </svg>
  );
}
