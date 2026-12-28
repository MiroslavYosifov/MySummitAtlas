"use client";

import { MountainScene } from "./MountainScene";
import { useState } from "react";
import { ArrowRight, ChevronRight, FlaskConical } from "lucide-react";
import { labCover, LabThumbnail } from "../labs/LabThumbnail";
import { t } from "../i18n";
import { starterCourseId, starterTopicId } from "@/shared/workspace/starter";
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
  const latest = labs.topics
    .filter(
      (topic) =>
        topic.created &&
        !["topic-summit-octopus-anatomy", "topic-summit-octopus", "topic-summit-memory", "topic-summit-bits"].includes(topic.id),
    )
    .at(-1);
  const topic = latest ?? labs.byTopic.get("topic-summit-octopus-anatomy") ?? labs.topics.at(-1);
  // The starter lab is a step in a learning path, so show the path first.
  const guided =
    topic?.id === starterTopicId && ctx.courses.some((course) => course.id === starterCourseId);
  const openTopic = () => (guided ? go("learning") : go("labs", topic?.id));
  const switches = !!demo && !!topic && labs.items(topic.id).includes(demo);
  const cover = !switches && !!labCover(topic?.id);
  return (
    <section className={"lab-spotlight summit-scene" + (switches || cover ? "" : " lab-plain")}>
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
              <button onClick={openTopic}>
                {topic.created ? topic.name : t(topic.name)}
              </button>
            </h2>
          </>
        ) : (
          <h2>
            <button onClick={() => go("labs")}>
              {t("Създай първия си лаб")} <ChevronRight size={20} />
            </button>
          </h2>
        )}
      </div>
      {switches && <Switches />}
      {cover && (
        <button
          className="lab-graphic"
          aria-label={t(guided ? "Отвори пътеката" : "AI визуализация")}
          onClick={openTopic}
        >
          <LabThumbnail binary={false} topicId={topic?.id} />
        </button>
      )}
    </section>
  );
}
