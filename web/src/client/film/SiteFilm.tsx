"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { FlaskConical, Pause, Play, RotateCcw } from "lucide-react";
import { translate, type Language } from "../i18n";
import { fileOf, timeline } from "./chapters";
import { stringLab } from "./string";

// The same width as in film.css, where the frame becomes tall.
const phone = "(max-width: 599px)";
const still = "(prefers-reduced-motion: reduce)";
function useMedia(media: string) {
  return useSyncExternalStore(
    (change) => {
      const query = window.matchMedia(media);
      query.addEventListener("change", change);
      return () => query.removeEventListener("change", change);
    },
    () => window.matchMedia(media).matches,
    () => false,
  );
}

type Props = {
  language: Language;
  inert: boolean;
  /** The button after the end of the video. */
  next: { label: string; run: (button: HTMLElement) => void };
};

/** A recording of the real app. The visitor can jump between its chapters and try the lab from it. */
export function SiteFilm(props: Props) {
  const shape = useMedia(phone) ? "tall" : "wide";
  // Every language and shape is another recording, so it starts from the beginning.
  return <Player key={props.language + shape} {...props} shape={shape} />;
}

function Player({ language, inert, next, shape }: Props & { shape: "wide" | "tall" }) {
  const video = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [wanted, want] = useState<boolean | null>(null);
  const [visible, setVisible] = useState(false);
  const [loaded, load] = useState(false);
  const [trying, tryLab] = useState(false);
  const reduced = useMedia(still);
  const t = (text: string) => translate(text, language);
  const { parts, total } = timeline(language, shape);
  const ended = time >= total - 0.05;
  const playing = (wanted ?? !reduced) && !trying && !ended;
  const running = playing && visible && !inert;

  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (entry.isIntersecting) load(true);
    }, { threshold: 0.35 });
    watch.observe(video.current!);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    const el = video.current!;
    if (!running) return el.pause();
    // The browser may refuse to start by itself, for example in a power saving mode.
    el.play().catch((error: DOMException) => {
      if (error.name === "NotAllowedError") want(false);
    });
    let frame = requestAnimationFrame(function step() {
      if (!el.seeking) setTime(el.currentTime);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);

  function seek(to: number) {
    tryLab(false);
    setTime(to);
    video.current!.currentTime = to;
  }
  function toggle() {
    if (ended) seek(0);
    tryLab(false);
    want(!playing);
  }
  const now = parts.findLast((part) => time >= part.start)!;
  const label = t(ended ? "Гледай отначало" : playing ? "Пауза" : "Пусни");
  return (
    <section className="film" inert={inert} aria-label={t("Видео: как работи MySummitAtlas")}>
      <div className="film-stage">
        <picture>
          <source media={phone} srcSet={fileOf(language, "tall") + ".webp"} />
          <img src={fileOf(language, "wide") + ".webp"} alt="" />
        </picture>
        <video ref={video} src={loaded ? fileOf(language, shape) + ".mp4" : undefined} muted playsInline preload="auto" aria-hidden="true"
          onClick={toggle} onEnded={() => setTime(total)} />
        {trying && <iframe title={t("Интерактивен преглед")} sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={stringLab(language)} />}
        {ended && (
          <div className="film-end">
            <p>{t("Сега е твой ред")}</p>
            <button type="button" className="s-btn accent" onClick={(event) => next.run(event.currentTarget)}>{next.label}</button>
          </div>
        )}
      </div>
      <div className="film-caption">
        <p>{t(trying ? "Премести плъзгачите и дръпни струната." : now.text)}</p>
        {now.id === "lab" && (
          <button type="button" className="s-btn" onClick={() => tryLab(!trying)}>
            {trying ? <Play size={17} /> : <FlaskConical size={17} />}
            {t(trying ? "Към видеото" : "Пробвай лаба")}
          </button>
        )}
      </div>
      <div className="film-controls">
        <button type="button" className="film-play" aria-label={label} title={label} onClick={toggle}>
          {ended ? <RotateCcw size={19} /> : playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
        </button>
        <div className="film-timeline">
          <div className="film-bar" aria-hidden="true">
            {parts.map((part) => (
              <i key={part.id} style={{ flex: part.length }}>
                <b style={{ width: Math.min(100, Math.max(0, ((time - part.start) / part.length) * 100)) + "%" }} />
              </i>
            ))}
          </div>
          <input type="range" min={0} max={Math.floor(total)} step={1} value={Math.round(time)} aria-label={t("Време във видеото")}
            aria-valuetext={`${Math.floor(time)} / ${Math.floor(total)}` + ("name" in now ? ", " + t(now.name) : "")}
            onChange={(event) => seek(Number(event.target.value))} />
          <div className="film-chapters">
            {parts.map((part) =>
              "name" in part ? (
                <button key={part.id} type="button" aria-current={part === now ? "step" : undefined} style={{ flex: part.length }}
                  onClick={() => {
                    // Slightly inside, so the frame is not the last one of the chapter before.
                    seek(part.start + 0.05);
                    if (!reduced) want(true);
                  }}>
                  {t(part.name)}
                </button>
              ) : (
                <span key={part.id} style={{ flex: part.length }} />
              ),
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
