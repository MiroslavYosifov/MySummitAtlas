import type { CSSProperties, ReactNode } from "react";
import { ArrowRight, Check, Rocket } from "lucide-react";
import {
  ease, goodDay, hits, lastDay, model, presence, since, typed, type Chapter, type Flight, type Story,
} from "./script";
import { isNarrow, type Size, type SkyState } from "./Sky";

type Scene = { time: number; t: (text: string) => string; story: Story };
const show = (opacity: number, rise = 0): CSSProperties => ({ opacity, transform: `translateY(${((1 - opacity) * rise).toFixed(1)}px)` });

function Layer({ id, time, children, live = false }: { id: Chapter; time: number; children: ReactNode; live?: boolean }) {
  const opacity = presence(id, time);
  if (!opacity || since(id, time) < 0) return null;
  return (
    <div className={"film-scene film-" + id} style={show(opacity, 14)} aria-hidden={live ? undefined : true} inert={!live}>
      {children}
    </div>
  );
}

export function Intro({ time, t }: Scene) {
  return (
    <Layer id="intro" time={time}>
      <p className="film-title">{t("Как би стигнал до Марс?")}</p>
      <p>{t("Виж как една голяма цел става истински проект.")}</p>
    </Layer>
  );
}

export function Goal({ time, t, story }: Scene) {
  const s = since("goal", time), saved = s > 4.3;
  return (
    <Layer id="goal" time={time}>
      <div className="film-card">
        <small>{t("Нова цел")}</small>
        <b className="film-name" data-typing={s < 1.8}>{typed(story.goal.name, s - 0.9, 18)}</b>
        <p>{typed(story.goal.details, s - 1.8, 48)}</p>
        <span className="film-button" data-pressed={s > 4 && s < 4.3} data-done={saved}>
          {saved && <Check size={16} />}
          {t(saved ? "Запазено" : "Запази")}
        </span>
      </div>
    </Layer>
  );
}

/** The topics are stops on the way between the planets. */
export function Learning({ time, sky, size, story }: Omit<Scene, "t"> & { sky: SkyState; size: Size }) {
  const s = since("learning", time);
  const done = s > 5;
  return (
    <Layer id="learning" time={time}>
      <p className="film-heading">{story.course}</p>
      {story.topics.map((name, i) => {
        const at = sky.route([0.2, 0.42, 0.63, 0.83][i]);
        const current = i === 1;
        return (
          <div key={name} className="film-stop" data-current={current} data-side={i < 2 ? "right" : isNarrow(size) ? "left" : undefined}
            style={{ left: at.x, top: at.y, opacity: ease(s, 1 + i * 0.4, 1.5 + i * 0.4) }}>
            <i data-done={i === 0 ? s > 2.6 : current && done}>{(i === 0 ? s > 2.6 : current && done) && <Check size={13} strokeWidth={3.5} />}</i>
            <span>
              <b>{name}</b>
              {current && <small style={{ opacity: ease(s, 3.2, 3.8) }}>{story.topic}</small>}
            </span>
          </div>
        );
      })}
    </Layer>
  );
}

export function Lab({ time, t, flight, own, flying, steer, launch }: Scene & {
  flight: Flight;
  /** The visitor has taken over. */
  own: boolean;
  flying: boolean;
  steer: (day: number) => void;
  launch: (good?: boolean) => void;
}) {
  const s = since("lab", time);
  const landed = flight.part >= 1, hit = hits(flight.launch), day = Math.round(flight.launch);
  const label = t("Ден {n}").replace("{n}", String(day));
  const angle = String(Math.round(Math.abs(model.miss(flight.launch))));
  return (
    <Layer id="lab" time={time} live>
      <div className="film-card film-panel">
        <label>
          <span>{t("Ден на изстрелване")}</span>
          <output>{label}</output>
          <input type="range" min={0} max={lastDay} value={day} aria-valuetext={label}
            style={{ "--at": (day / lastDay) * 100 + "%" } as CSSProperties}
            onPointerDown={() => !flying && steer(day)}
            onChange={(event) => steer(Number(event.target.value))} />
        </label>
        <button type="button" className="film-launch" data-pressed={!own && s > 4.1 && s < 4.5} disabled={flying} onClick={() => launch()}>
          <Rocket size={17} aria-hidden="true" />
          {t("Изстреляй кораба")}
        </button>
        <p className="film-result" role={own ? "status" : undefined} data-ok={landed ? hit : undefined}>
          {landed
            ? hit
              ? t("Корабът стигна до Марс!")
              : t("Корабът се размина с Марс с {n}°. Опитай друг ден.").replace("{n}", angle)
            : t("Краят на пътя трябва да съвпадне с пунктирания кръг. Там ще бъде Марс.")}
        </p>
        {own && landed && !hit && day !== goodDay && (
          <button type="button" className="film-help" onClick={() => launch(true)}>{t("Покажи ми подходящ ден")}</button>
        )}
      </div>
    </Layer>
  );
}

export function Note({ time, t, story }: Scene) {
  const s = since("note", time);
  return (
    <Layer id="note" time={time}>
      <div className="film-card">
        <small>{t("Бележка")}</small>
        <b className="film-name">{story.note.name}</b>
        <p>{typed(story.note.idea, s - 0.8, 85)}</p>
        <ul>
          {story.note.points.map((point, i) => (
            <li key={point} style={show(ease(s, 2.8 + i * 0.45, 3.2 + i * 0.45), 8)}>{point}</li>
          ))}
        </ul>
      </div>
      <p className="film-link" style={show(ease(s, 1.4, 2), 8)}>{t("Свързан лаб")}: {story.lab}</p>
    </Layer>
  );
}

export function Project({ time, t, story }: Scene) {
  const s = since("project", time);
  const done = [1.6, 2.2, 2.8].filter((at) => s > at).length;
  const { tasks } = story.project;
  const links = [t("Цел"), t("Обучение"), t("Лаб"), t("Бележка")];
  return (
    <Layer id="project" time={time}>
      <div className="film-card">
        <small>{t("Проект")}</small>
        <b className="film-name">{story.project.name}</b>
        <div className="film-progress"><i style={{ width: (100 * (ease(s, 1.6, 2) + ease(s, 2.2, 2.6) + ease(s, 2.8, 3.2))) / tasks.length + "%" }} /></div>
        {tasks.map((task, i) => (
          <p key={task} className="film-task" data-done={i < done} style={show(ease(s, 0.4 + i * 0.15, 0.8 + i * 0.15), 8)}>
            <i>{i < done && <Check size={12} strokeWidth={3.5} />}</i>
            {task}
          </p>
        ))}
        <div className="film-links">
          <small>{t("Свързани записи")}</small>
          {links.map((name, i) => (
            <span key={name} style={show(ease(s, 3.6 + i * 0.3, 4 + i * 0.3), 14)}>{name}</span>
          ))}
        </div>
      </div>
    </Layer>
  );
}

export function End({ time, t, start }: Scene & { start: (button: HTMLElement) => void }) {
  const s = since("finale", time);
  return (
    <Layer id="finale" time={time} live>
      <p className="film-title" style={show(ease(s, 1.6, 2.4), 14)}>{t("Сега е твой ред")}</p>
      <p style={show(ease(s, 2, 2.8), 14)}>{t("Мисията те чака като първи пример в новия ти акаунт.")}</p>
      <button type="button" className="film-launch" style={show(ease(s, 2.4, 3.2), 14)} onClick={(event) => start(event.currentTarget)}>
        {t("Започни мисията")}
        <ArrowRight size={17} aria-hidden="true" />
      </button>
    </Layer>
  );
}
