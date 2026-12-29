"use client";

import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { lessonTree } from "@/shared/workspace/lessonTree";
import { keyFor, studyPath } from "@/shared/domain/lessons";
import { uiLocale, t } from "../i18n";
import { starterCourseId } from "@/shared/workspace/starter";
import type { Context } from "../core/context";
import { AtlasTerrain } from "./AtlasTerrain";
import { Peak } from "./Peak";
import { SkyScene } from "./sky/SkyScene";

function displayName(name: string) {
  return name === "Алгоритми и структури от данни" ? t("Алгоритми") : name;
}

const perPage = 6;
// The outline each place on the map uses.
const shapes = [[0], [0, 1], [0, 1, 3], [0, 1, 3, 2], [0, 1, 3, 4, 5], [0, 1, 2, 3, 4, 5]];

function Today() {
  const [today, setToday] = useState("");
  const locale = uiLocale();
  useEffect(() => {
    function refresh() {
      const text = new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
      setToday(text.charAt(0).toUpperCase() + text.slice(1));
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, [locale]);
  return <div className="atlas-day">{today}</div>;
}

export function AtlasHero({ ctx }: { ctx: Context }) {
  const [choice, choose] = useState("");
  const routes = ctx.courses.map((course) => {
    const { leaves, stats } = lessonTree(course.lessons);
    const focused = leaves.find((l) => !l.done && ctx.prefs.focus?.includes(keyFor(course, l)));
    return { course, stats, focused, next: focused ?? leaves.find((l) => !l.done) };
  });
  const active =
    routes.find((r) => r.course.id === choice) ??
    routes.find((r) => r.focused) ??
    routes.filter((r) => r.next && r.stats.done).sort((a, b) => b.stats.percent - a.stats.percent)[0] ??
    routes.find((r) => r.next) ??
    routes[0];
  const index = routes.indexOf(active);
  const pages = Math.ceil(routes.length / perPage);
  const shift = (step: number) =>
    choose(routes[((Math.floor(index / perPage) + step + pages) % pages) * perPage].course.id);
  const start = perPage * Math.floor(Math.max(0, index) / perPage);
  const selected = routes.slice(start, start + perPage);
  // Next to the tutorial, keep a place for the first path of the person's own.
  const vacant = routes.length > 0 && routes.every((r) => r.course.id === starterCourseId);
  const places = shapes[selected.length - 1 + Number(vacant)];
  const remaining = active ? active.stats.total - active.stats.done : 0;
  // The tutorial is finished and nothing else is waiting, so point to the person's own path.
  const summit = active?.course.id === starterCourseId && !!active.stats.total && !routes.some((r) => r.next);
  const go = () => {
    if (!active) return ctx.addCourse();
    const { course, next } = active;
    ctx.go("learning", next ? studyPath(course.id, next.id) : course.id);
  };
  return (
    <section className="atlas-hero" data-empty={!active}>
      <div className="atlas-greeting">
        <Today />
        <h1>
          {t("Здравей")}
          {ctx.prefs.name ? ", " + ctx.prefs.name : ""}!
        </h1>
      </div>
      <AtlasTerrain key={selected.map((route) => route.course.id).join(":") + vacant} />
      <div className="summit-scene atlas-climb">
        <SkyScene kind="summit" />
        <span className="atlas-here">{t("Ти си тук")}</span>
        <div aria-live="polite">
          <h2 title={active?.next?.name ?? active?.course.name}>
            {summit ? t("Първият ти връх е изкачен") : active?.next?.name ?? active?.course.name ?? t("Нова учебна пътека")}
          </h2>
          <p title={active?.course.name}>
            {!active ? (
              t("Създай пътека, за да следиш темите си.")
            ) : !active.stats.total ? (
              t("Добави първата си тема")
            ) : !remaining ? (
              t(summit ? "Избери какво да научиш след октопода." : "Завършена пътека")
            ) : (
              <>
                <span>{displayName(active.course.name)}</span>
                {" · "}
                {remaining} {t(remaining === 1 ? "тема до върха" : "теми до върха")}
              </>
            )}
          </p>
        </div>
        <button className="climb-action" onClick={summit ? ctx.addCourse : go}>
          {t(
            summit
              ? "Създай своя пътека"
              : !active ? "Нова учебна пътека" : active.next ? "Продължи изкачването" : "Отвори пътеката")}
        </button>
      </div>
      {active && (
        <div className="atlas-map" data-peaks={places.length} role="group" aria-label={t("Учебен прогрес")}>
          {selected.map(({ course, stats }, i) => {
            const current = active.course.id === course.id;
            const caption = stats.total
              ? stats.done + " " + t("от") + " " + stats.total + " " + t(stats.total === 1 ? "тема" : "теми")
              : t("Добави първа тема");
            return (
              <button
                type="button"
                className={"atlas-peak " + course.tone}
                key={course.id}
                title={course.name + " · " + caption}
                aria-label={course.name + " · " + caption}
                aria-pressed={current}
                onClick={() => (current ? go() : choose(course.id))}
              >
                <Peak
                  shape={places[i]}
                  total={stats.total}
                  done={stats.done}
                  marker={current}
                />
                <span>
                  <b>{displayName(course.name)}</b>
                  <small>{caption}</small>
                </span>
              </button>
            );
          })}
          {vacant && (
            <button type="button" className="atlas-peak violet" onClick={ctx.addCourse}>
              <Peak shape={places[selected.length]} total={0} done={0} marker={false} />
              <span>
                <small>{t("Добави първата си тема")}</small>
              </span>
            </button>
          )}
        </div>
      )}
      {routes.length > perPage && (
        <div className="atlas-switch">
          <button aria-label={t("Предишни пътеки")} onClick={() => shift(-1)}>
            <ChevronLeft size={18} />
          </button>
          <button aria-label={t("Следващи пътеки")} onClick={() => shift(1)}>
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </section>
  );
}
