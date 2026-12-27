"use client";

import { MountainScene } from "./MountainScene";
import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  ChartNoAxesCombined,
  ChevronRight,
  FlaskConical,
  SquareCheck,
} from "lucide-react";
import { activityTab, studioPath, topicPath } from "../labs/paths";
import { LabThumbnail } from "../labs/LabThumbnail";
import { t } from "../i18n";
import type { Context } from "./context";

function Switches() {
  const [value, setValue] = useState(5);
  return (
    <div className="demo-wrap">
      <div className="bit-goal">{t("Превключи битовете, за да получиш 6.")}</div>
      <div className="bit-demo" role="group" aria-label={t("Двоични превключватели")}>
        {[4, 2, 1].map((weight) => (
          <button
            type="button"
            key={weight}
            aria-pressed={!!(value & weight)}
            aria-label={t("Бит със стойност") + " " + weight}
            onClick={() => setValue((v) => v ^ weight)}
          >
            <span>{weight}</span>
            <b>{Number(!!(value & weight))}</b>
          </button>
        ))}
        <output aria-live="polite">
          <b>= {value}</b>
        </output>
      </div>
      <small role="status">
        {value === 6
          ? t("Точно така! 4 + 2 = 6.")
          : value.toString(2).padStart(3, "0") + "₂ = " + value + "₁₀"}
      </small>
    </div>
  );
}

export function LabSpotlight({ ctx }: { ctx: Context }) {
  const { labs, go } = ctx;
  const demo = labs.activities.find((c) => c.id === "card-summit-switches");
  const focused = ctx.prefs.focus?.map((id) => labs.byTopic.get(id)).find(Boolean);
  const topic =
    focused ??
    (demo && labs.topicOf(demo)) ??
    labs.topics.find((l) => labs.items(l.id).some((c) => c.type === "simulator")) ??
    labs.topics[0];
  const items = topic ? labs.items(topic.id) : [];
  const sims = items.filter((c) => activityTab(c) === "simulation");
  const primary = sims.length === 1 && sims[0].type === "simulator" ? sims[0] : undefined;
  const steps = [
    { id: "theory", name: "Теория", icon: BookOpen },
    { id: "simulation", name: "AI визуализация", icon: ChartNoAxesCombined },
    { id: "exercise", name: "Упражнение", icon: SquareCheck },
  ] as const;
  return (
    <section className="lab-spotlight summit-scene">
      <MountainScene />
      <div className="spotlight-title">
        <button type="button" className="lab-index" onClick={() => go("labs")}>
          <FlaskConical size={17} />
          {t("Лабове")}
          <ArrowRight size={15} />
        </button>
        {topic ? (
          <>
            <h2>
              <button onClick={() => go("labs", topicPath(topic.id, "overview"))}>
                {topic.created ? topic.name : t(topic.name)}
              </button>
            </h2>
            <nav aria-label={t("Раздели на лаба")}>
              {steps.map(({ id, name, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() =>
                    go("labs", id === "simulation" && primary ? studioPath(primary) : topicPath(topic.id, id))
                  }
                >
                  <Icon size={16} />
                  {t(name)}
                </button>
              ))}
            </nav>
          </>
        ) : (
          <h2>
            <button onClick={() => go("labs")}>
              {t("Създай първия си лаб")} <ChevronRight size={20} />
            </button>
          </h2>
        )}
      </div>
      {demo && sims.includes(demo) ? (
        <Switches />
      ) : (
        <button
          className="lab-graphic"
          aria-label={t("AI визуализация")}
          onClick={() =>
            go("labs", primary ? studioPath(primary) : topic ? topicPath(topic.id, "simulation") : undefined)
          }
        >
          <LabThumbnail binary={false} />
        </button>
      )}
    </section>
  );
}
