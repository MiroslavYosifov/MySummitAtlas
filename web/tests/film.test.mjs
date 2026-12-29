import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
const { play, opening, waits, flightOf } = await import("../src/client/auth/film/player.ts");
const { chapters, goodDay, hits, settled, startOf, starts, story, total } = await import("../src/client/auth/film/script.ts");
const Scenes = await import("../src/client/auth/film/Scenes.tsx");
const { skyAt } = await import("../src/client/auth/film/Sky.tsx");
const { translate } = await import("../src/client/i18n/index.ts");

const run = (state, seconds) => {
  for (let i = 0; i < seconds * 10; i++) state = play(state, { type: "tick", seconds: 0.1 });
  return state;
};
const size = { width: 860, height: 560 };

test("the film plays to the end, stops there and starts again", () => {
  const end = run(opening, total + 1);
  assert.equal(end.time, total);
  assert.equal(end.playing, false);
  assert.deepEqual(play(end, { type: "play", on: true }), { time: 0, playing: true, pilot: null });
  assert.equal(play(opening, { type: "seek", time: 999 }).time, total);
  assert.equal(play(opening, { type: "chapter", index: 3, still: false }).time, starts[3]);
  assert.deepEqual(play(opening, { type: "chapter", index: 3, still: true }), { time: settled(3), playing: false, pilot: null });
});

test("the launch in the film reaches Mars", () => {
  assert.ok(hits(goodDay));
  assert.deepEqual(flightOf({ ...opening, time: startOf("note") }), { launch: goodDay, part: 1 });
});

test("the film waits for the visitor's launch and goes on after a hit", () => {
  const lab = { ...opening, time: startOf("lab") + 2, playing: true };
  const miss = play(lab, { type: "steer", launch: 10 });
  assert.ok(waits(miss));
  assert.equal(run(miss, 3).time, lab.time);
  const fallen = run(play(miss, { type: "launch" }), 8);
  assert.deepEqual([fallen.time, fallen.pilot.flying, fallen.pilot.part], [lab.time, false, 1]);
  const hit = run(play(fallen, { type: "launch", good: true }), 6);
  assert.ok(hit.time >= startOf("note") && !waits(hit));
  // The note keeps the visitor's own flight. A new visit to the lab starts again.
  assert.equal(play(hit, { type: "seek", time: startOf("lab") }).pilot, null);
  assert.equal(play(miss, { type: "play", on: true }).pilot, null);
});

test("every scene is drawn in every language", () => {
  for (const language of ["bg", "en", "ko"]) {
    const props = { t: (text) => translate(text, language), story: story(language), size, steer() {}, launch() {}, start() {}, own: false, flying: false };
    chapters.forEach((_, i) => {
      const time = settled(i), flight = flightOf({ ...opening, time });
      const sky = skyAt(time, size, flight);
      const html = Object.values(Scenes).map((Scene) => renderToStaticMarkup(createElement(Scene, { ...props, time, flight, sky }))).join("");
      assert.ok(html.length > 100);
      assert.doesNotMatch(html, /NaN|undefined/);
      if (language !== "bg") assert.doesNotMatch(html, /[а-я]/i);
    });
  }
});
