"use client";

import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { lessonTree } from "@/shared/workspace/lessonTree";
import { keyFor, studyPath } from "../learning/lessons";
import { Contours } from "../ui/Contours";
import { uiLocale, t } from "../i18n";
import { starterCourseId } from "@/shared/workspace/starter";
import type { Context } from "./context";
import { AtlasTerrain } from "./AtlasTerrain";
import { MountainScene } from "./MountainScene";

function displayName(name: string) {
  return name === "Алгоритми и структури от данни" ? t("Алгоритми") : name;
}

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
  const shift = (step: number) => choose(routes[(index + step + routes.length) % routes.length].course.id);
  const start = 5 * Math.floor(Math.max(0, index) / 5);
  const selected = routes.slice(start, start + 5);
  // Place the smallest path in the narrow valley on the left.
  if (selected.length === 5) {
    const smallest = selected.reduce((a, b) => (a.stats.total < b.stats.total ? a : b));
    selected.unshift(...selected.splice(selected.indexOf(smallest), 1));
  }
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
      <AtlasTerrain key={selected.map((route) => route.course.id).join(":")} />
      {active && (
        <div className="atlas-map" data-peaks={selected.length} role="group" aria-label={t("Учебен прогрес")}>
          {selected.map(({ course, stats }, i) => {
            const current = active.course.id === course.id;
            const caption = stats.done + " " + t("от") + " " + stats.total;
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
                <Contours
                  variant={[1, 0, 2, 3, 1][i]}
                  total={stats.total}
                  done={stats.done}
                  marker={current && !!stats.total}
                  summit
                />
                <span>
                  <b>{displayName(course.name)}</b>
                  <em>{caption}</em>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {routes.length > 1 && (
        <div className="atlas-switch" data-paged={routes.length > 5}>
          <button aria-label={t("Предишна пътека")} onClick={() => shift(-1)}>
            <ChevronLeft size={18} />
          </button>
          <button aria-label={t("Следваща пътека")} onClick={() => shift(1)}>
            <ChevronRight size={18} />
          </button>
        </div>
      )}
      <div className="summit-scene atlas-climb">
        <MountainScene contrast />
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
        <small className="atlas-legend">
          {t(
            active.stats.total > 20 || !active.stats.total
              ? "Цветните линии показват напредъка ти."
              : "Една линия е една тема. Цветните вече са изкачени.",
          )}
        </small>
      )}
    </section>
  );
}
