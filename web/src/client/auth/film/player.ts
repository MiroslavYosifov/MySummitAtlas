import { chapters, filmFlight, goodDay, hits, indexAt, settled, starts, startOf, total, type Flight } from "./script";

/** A launch by the visitor. `part` passes 1 while the result is shown. */
export type Pilot = Flight & { flying: boolean; done: boolean };
/** `playing` is null until the visitor decides. Then the film starts alone unless motion is reduced. */
export type Player = { time: number; playing: boolean | null; pilot: Pilot | null };
export type Action =
  | { type: "tick"; seconds: number }
  | { type: "play"; on: boolean }
  | { type: "seek"; time: number }
  | { type: "chapter"; index: number; still: boolean }
  | { type: "steer"; launch: number }
  | { type: "launch"; good?: boolean };

export const opening: Player = { time: 0, playing: null, pilot: null };
const labEnd = startOf("note");
const flightSeconds = 3.6;
const resultSeconds = 1.6;

/** While the visitor flies, the film waits. */
export const waits = ({ pilot }: Player) => !!pilot && !pilot.done;
export const flightOf = ({ time, pilot }: Player): Flight =>
  pilot ? { launch: pilot.launch, part: Math.min(1, pilot.part) } : filmFlight(time);

export function play(state: Player, action: Action): Player {
  const { time, pilot } = state;
  // A new visit to the lab starts with the launch of the film.
  const go = (to: number, playing: boolean | null): Player => ({ time: to, playing, pilot: to < labEnd ? null : pilot });
  switch (action.type) {
    case "tick": {
      if (pilot && !pilot.done) {
        if (!pilot.flying) return state;
        const part = pilot.part + action.seconds / flightSeconds;
        if (part < 1) return { ...state, pilot: { ...pilot, part } };
        if (!hits(pilot.launch)) return { ...state, pilot: { ...pilot, part: 1, flying: false } };
        if (part < 1 + resultSeconds / flightSeconds) return { ...state, pilot: { ...pilot, part } };
        return { time: labEnd, playing: true, pilot: { ...pilot, part: 1, flying: false, done: true } };
      }
      const next = Math.min(total, time + action.seconds);
      return { ...state, time: next, playing: next === total ? false : state.playing };
    }
    case "play":
      if (action.on && time === total) return { ...opening, playing: true };
      return { time, playing: action.on, pilot: action.on && pilot && !pilot.done ? null : pilot };
    case "seek":
      return go(Math.min(total, Math.max(0, action.time)), state.playing);
    case "chapter":
      return go(action.still ? settled(action.index) : starts[action.index], !action.still);
    case "steer":
      return { ...state, pilot: { launch: action.launch, part: 0, flying: false, done: false } };
    case "launch": {
      const launch = action.good ? goodDay : flightOf(state).launch;
      return { ...state, pilot: { launch, part: 0, flying: true, done: false } };
    }
  }
}
export const chapterAt = (time: number) => chapters[indexAt(time)];
