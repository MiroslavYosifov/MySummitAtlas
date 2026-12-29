import { chapters, ease, indexAt, model, since, type Chapter, type Flight } from "./script";

export type Size = { width: number; height: number };
type Point = { x: number; y: number };
type Disc = Point & { r: number };
type Solar = Point & { unit: number };

const mix = (a: number, b: number, n: number) => a + (b - a) * n;
const blend = <T extends Record<string, number>>(a: T, b: T, n: number) =>
  Object.fromEntries(Object.keys(a).map((key) => [key, mix(a[key], b[key], n)])) as T;

export const isNarrow = ({ width }: Size) => width < 600;
const stars = Array.from({ length: 90 }, (_, i) => [(i * 0.7548777) % 1, (i * 0.5698403) % 1, 0.5 + (i % 4) * 0.35]);

// Where the camera sees the planets: x and y as a share of the picture, then the radius.
type View = [earth: [number, number, number], mars: [number, number, number]];
const wide: Record<string, View> = {
  intro: [[0.2, 0.74, 0.17], [0.82, 0.24, 0.085]],
  goal: [[-0.12, 1.05, 0.2], [0.79, 0.44, 0.21]],
  learning: [[0.09, 0.8, 0.1], [0.91, 0.2, 0.065]],
  project: [[-0.12, 0.6, 0.14], [1.1, 0.3, 0.16]],
  finale: [[0.1, 0.72, 0.09], [0.84, 0.3, 0.17]],
};
const narrow: Record<string, View> = {
  intro: [[0.2, 0.8, 0.19], [0.82, 0.16, 0.09]],
  goal: [[-0.3, 1.1, 0.2], [0.76, 0.25, 0.17]],
  learning: [[0.12, 0.88, 0.1], [0.88, 0.17, 0.07]],
  project: [[-0.3, 0.6, 0.14], [1.25, 0.1, 0.16]],
  finale: [[0.12, 0.47, 0.08], [0.8, 0.2, 0.15]],
};

/** The Sun of the simulation. In the note the whole system becomes a small picture. */
function solar(size: Size, chapter: Chapter): Solar {
  const { width: w, height: h } = size;
  const small = chapter === "note" || chapter === "project";
  if (isNarrow(size))
    return small ? { x: w * 0.5, y: h * 0.15, unit: h * 0.075 } : { x: w * 0.5, y: h * 0.27, unit: Math.min(w * 0.27, h * 0.155) };
  return small ? { x: w * 0.8, y: h * 0.4, unit: w * 0.085 } : { x: w * 0.32, y: h * 0.5, unit: Math.min(w * 0.18, h * 0.262) };
}

/** Everything that moves in the sky at one moment. */
export function skyAt(time: number, size: Size, { launch, part }: Flight) {
  const { width: w, height: h } = size;
  const i = indexAt(time), now = chapters[i].id, before = chapters[Math.max(0, i - 1)].id;
  const turn = ease(time, time - since(now, time), time - since(now, time) + 1.5);
  const sun = blend(solar(size, before), solar(size, now), turn);
  const day = launch + part * model.duration;
  const orbit = (radius: number, angle: number): Point => ({
    x: sun.x + radius * sun.unit * Math.cos((angle * Math.PI) / 180),
    y: sun.y - radius * sun.unit * Math.sin((angle * Math.PI) / 180),
  });
  const views = isNarrow(size) ? narrow : wide, scale = Math.min(w, h * 1.2);
  function planets(chapter: Chapter): [Disc, Disc] {
    if (chapter === "lab" || chapter === "note") {
      const r = Math.max(5, sun.unit * 0.085);
      return [
        { ...orbit(model.earth.radius, model.earthAngle(day)), r },
        { ...orbit(model.mars.radius, model.marsAngle(day)), r: r * 0.85 },
      ];
    }
    return views[chapter].map(([x, y, r]) => ({ x: x * w, y: y * h, r: r * scale })) as [Disc, Disc];
  }
  const [from, to] = [planets(before), planets(now)];
  const [earth, mars] = [blend(from[0], to[0], turn), blend(from[1], to[1], turn)];
  // The route between the planets rises above the straight line.
  const bend = isNarrow(size)
    ? { x: mix(earth.x, mars.x, 0.36), y: mix(earth.y, mars.y, 0.68) }
    : { x: mix(earth.x, mars.x, 0.42), y: Math.min(earth.y, mars.y) - h * 0.1 };
  const route = (u: number): Point => ({
    x: (1 - u) ** 2 * earth.x + 2 * u * (1 - u) * bend.x + u * u * mars.x,
    y: (1 - u) ** 2 * earth.y + 2 * u * (1 - u) * bend.y + u * u * mars.y,
  });
  return { earth, mars, bend, route, sun, orbit, day };
}
export type SkyState = ReturnType<typeof skyAt>;

const rings = [1.4, 1.85, 2.35, 2.95];
function Planet({ disc, fill, contours }: { disc: Disc; fill: string; contours: number }) {
  return (
    <g transform={`translate(${disc.x} ${disc.y}) scale(${disc.r})`}>
      {contours > 0.01 &&
        rings.map((n) => (
          <path
            key={n}
            className="film-contour"
            vectorEffect="non-scaling-stroke"
            transform={`scale(${n})`}
            opacity={contours * (0.6 - n * 0.17)}
            d="M-1 .1C-1.04 -.6 -.5 -1.02 .05 -.98S1.05 -.5 1 .1S.5 1.03 -.1 .99S-.97 .7 -1 .1Z"
          />
        ))}
      <circle r="1" fill={fill} />
    </g>
  );
}

function Ship({ at, toward, size = 1 }: { at: Point; toward: Point; size?: number }) {
  const angle = (Math.atan2(toward.y - at.y, toward.x - at.x) * 180) / Math.PI;
  return <path className="film-ship" transform={`translate(${at.x} ${at.y}) rotate(${angle}) scale(${size})`} d="M14 0L-9 -8L-4 0L-9 8Z" />;
}

export function Sky({ sky, size, time, flight }: { sky: SkyState; size: Size; time: number; flight: Flight }) {
  const { earth, mars, bend, route, sun, orbit } = sky;
  const { width, height } = size;
  const s = (id: Chapter) => since(id, time);
  const system = ease(s("lab"), 0.3, 1.5) * (1 - ease(s("project"), 0, 0.7));
  // The ship stops at the surface.
  let landing = 1;
  while (landing > 0.5 && Math.hypot(route(landing).x - mars.x, route(landing).y - mars.y) < mars.r + 9) landing -= 0.01;
  const flown = s("finale") > 0 ? landing * ease(s("finale"), 0.4, 3.4) : s("learning") > 0 ? 0.1 + 0.43 * ease(s("learning"), 1.4, 4.8) : 0.5 * ease(s("intro"), 0.8, 5);
  const line = ease(s("intro"), 0.2, 1.4) * (1 - ease(s("goal"), 0, 0.6)) + ease(s("learning"), 0.5, 1.4) * (1 - ease(s("lab"), 0, 0.5)) + ease(s("finale"), 0, 0.8);
  const flag = ease(s("goal"), 4.4, 5) * (1 - ease(s("lab"), 0, 0.5)) + ease(s("finale"), 0.2, 0.9);
  const { launch, part } = flight;
  const track = (from: number, to: number) =>
    Array.from({ length: 49 }, (_, i) => {
      const at = model.ship(launch, launch + model.duration * mix(from, to, i / 48));
      const { x, y } = orbit(at.radius, at.angle);
      return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join("");
  const at = (share: number) => {
    const { radius, angle } = model.ship(launch, launch + model.duration * share);
    return orbit(radius, angle);
  };
  const arrival = orbit(model.mars.radius, model.marsAngle(launch + model.duration));
  const contours = 1 - system;
  return (
    <svg className="film-sky" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <defs>
        <radialGradient id="film-earth" cx=".35" cy=".3"><stop stopColor="#a9d4ff" /><stop offset="1" stopColor="#2c62c9" /></radialGradient>
        <radialGradient id="film-mars" cx=".35" cy=".3"><stop stopColor="#ffb68a" /><stop offset="1" stopColor="#b4451d" /></radialGradient>
      </defs>
      {stars.map(([x, y, r], i) => (
        <circle key={i} cx={(((x * width - time * (1 + (i % 3)) * 1.6) % width) + width) % width} cy={y * height} r={r} fill="#fff" opacity={0.2 + (i % 5) * 0.12} />
      ))}
      {line > 0 && (
        <g opacity={line}>
          <path className="film-route" d={`M${earth.x} ${earth.y}Q${bend.x} ${bend.y} ${mars.x} ${mars.y}`} />
        </g>
      )}
      {system > 0 && (
        <g opacity={system}>
          <circle className="film-orbit" cx={sun.x} cy={sun.y} r={sun.unit} stroke="#5b8fe8" />
          <circle className="film-orbit" cx={sun.x} cy={sun.y} r={sun.unit * model.mars.radius} stroke="#e07a4c" />
          <circle cx={sun.x} cy={sun.y} r={sun.unit * 0.11} fill="#ffd166" />
          <path className="film-route" d={track(part, 1)} />
          {part > 0 && <path className="film-flown" d={track(0, part)} />}
          <circle className="film-ghost" cx={arrival.x} cy={arrival.y} r={Math.max(7, sun.unit * 0.12)} />
        </g>
      )}
      <Planet disc={earth} fill="url(#film-earth)" contours={contours} />
      <Planet disc={mars} fill="url(#film-mars)" contours={contours} />
      {line > 0 && <g opacity={line}><Ship at={route(flown)} toward={route(flown + 0.02)} /></g>}
      {flag > 0 && (
        <g opacity={flag} transform={`translate(${mars.x} ${mars.y - mars.r}) scale(${Math.max(0.6, mars.r / 90)})`}>
          <path d="M0 3V-38" stroke="#fff" strokeWidth="2.5" />
          <path d="M1 -38L28 -29L1 -20Z" fill="#fff" />
        </g>
      )}
      {system > 0 && part > 0 && <g opacity={system}><Ship at={at(part)} toward={at(Math.min(1, part + 0.01))} size={Math.min(1, sun.unit / 110)} /></g>}
    </svg>
  );
}
