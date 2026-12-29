"use client";

import { useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { translate, type Language } from "../../i18n";
import { End, Goal, Intro, Lab, Learning, Note, Project } from "./Scenes";
import { chapterAt, flightOf, opening, play, waits } from "./player";
import { chapters, ease, presence, since, starts, story, total } from "./script";
import { Sky, skyAt } from "./Sky";

const still = "(prefers-reduced-motion: reduce)";
function useStill() {
  return useSyncExternalStore(
    (change) => {
      const query = window.matchMedia(still);
      query.addEventListener("change", change);
      return () => query.removeEventListener("change", change);
    },
    () => window.matchMedia(still).matches,
    () => false,
  );
}

/** A short film of the Mission to Mars. The visitor can rewind it and fly the ship in the lab. */
export function MissionFilm({ language, inert, start }: { language: Language; inert: boolean; start: (button: HTMLElement) => void }) {
  const [player, act] = useReducer(play, opening);
  const [size, setSize] = useState({ width: 860, height: 560 });
  const [visible, setVisible] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const reduced = useStill();
  const records = useMemo(() => story(language), [language]);
  const t = (text: string) => translate(text, language);
  const { time, pilot } = player;
  const playing = player.playing ?? !reduced;
  const running = visible && !inert && (waits(player) ? !!pilot?.flying : playing);

  useEffect(() => {
    const el = stage.current!;
    const resize = new ResizeObserver(() => setSize({ width: el.clientWidth, height: el.clientHeight }));
    const watch = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.35 });
    resize.observe(el);
    watch.observe(el);
    return () => {
      resize.disconnect();
      watch.disconnect();
    };
  }, []);
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      // A hidden tab stops the frames. Continue from the same moment after it.
      act({ type: "tick", seconds: Math.min(0.1, Math.max(0, now - last) / 1000) });
      last = now;
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);

  const flight = flightOf(player);
  const sky = skyAt(time, size, flight);
  const now = chapterAt(time);
  const scene = { time, t, story: records };
  const ended = time === total;
  const paused = !playing || waits(player);
  const label = t(ended ? "Гледай отначало" : paused ? "Пусни" : "Пауза");
  const at = (time / total) * 100;
  return (
    <section className="film public-window" inert={inert} aria-label={t("Филм: мисия до Марс")}>
      <div className="film-stage" ref={stage}>
        <Sky sky={sky} size={size} time={time} flight={flight} />
        <Intro {...scene} />
        <Goal {...scene} />
        <Learning {...scene} sky={sky} size={size} />
        <Lab {...scene} flight={flight} own={waits(player)} flying={!!pilot?.flying}
          steer={(launch) => act({ type: "steer", launch })} launch={(good) => act({ type: "launch", good })} />
        <Note {...scene} />
        <Project {...scene} />
        <End {...scene} start={start} />
      </div>
      <p className="film-caption" style={{ opacity: "text" in now ? ease(since(now.id, time), 0.1, 0.6) * presence(now.id, Math.max(time, starts[chapters.indexOf(now)] + 1)) : 0 }}>
        {"text" in now ? t(now.text) : "\u00a0"}
      </p>
      <div className="film-controls">
        <button type="button" className="film-play" aria-label={label} title={label} onClick={() => act({ type: "play", on: paused || ended })}>
          {ended ? <RotateCcw size={19} /> : paused ? <Play size={19} fill="currentColor" /> : <Pause size={19} fill="currentColor" />}
        </button>
        <div className="film-timeline">
          <div className="film-bar" aria-hidden="true">
            {chapters.map(({ id, length }, i) => (
              <i key={id} style={{ flex: length }}><b style={{ width: Math.min(100, Math.max(0, ((time - starts[i]) / length) * 100)) + "%" }} /></i>
            ))}
            <svg viewBox="-10 -9 25 18" style={{ left: at + "%" }}><path d="M14 0L-9 -8L-4 0L-9 8Z" /></svg>
          </div>
          <input type="range" min={0} max={total} step={0.5} value={Math.round(time * 2) / 2} aria-label={t("Време във филма")}
            aria-valuetext={`${Math.floor(time)} / ${total}` + ("name" in now ? ", " + t(now.name) : "")}
            onChange={(event) => act({ type: "seek", time: Number(event.target.value) })} />
          <div className="film-chapters">
            {chapters.map((chapter, index) =>
              "name" in chapter ? (
                <button key={chapter.id} type="button" aria-current={chapter === now ? "step" : undefined} style={{ flex: chapter.length }}
                  onClick={() => act({ type: "chapter", index, still: reduced })}>
                  {t(chapter.name)}
                </button>
              ) : (
                <span key={chapter.id} style={{ flex: chapter.length }} />
              ),
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
