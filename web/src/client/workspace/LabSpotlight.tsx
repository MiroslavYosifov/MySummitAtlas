"use client";

import { ArrowRight, FlaskConical } from "lucide-react";
import { t } from "../i18n";
import { markdownPreview } from "../ui/markdownPreview";
import type { Context } from "../core/context";
import { SkyScene } from "./sky/SkyScene";

export function LabSpotlight({ ctx }: { ctx: Context }) {
  const { labs, go } = ctx;
  const latest = labs.topics
    .filter(
      (topic) =>
        topic.created &&
        !["topic-summit-octopus-anatomy", "topic-summit-octopus", "topic-summit-memory", "topic-summit-bits"].includes(topic.id),
    )
    .at(-1);
  const topic = latest ?? labs.byTopic.get("topic-summit-octopus-anatomy") ?? labs.topics.at(-1);
  const details = topic ? markdownPreview(topic.details, 220) : t("Създай визуализация с AI и я изследвай.");
  return (
    <section className="lab-spotlight summit-scene">
      <SkyScene kind="sky" />
      <div className="lab-copy" data-quiet>
        <h2>{!topic ? t("Създай първия си лаб") : topic.created ? topic.name : t(topic.name)}</h2>
        {details && <p>{details}</p>}
      </div>
      {/* The button covers the whole card, so a click anywhere opens the lab. */}
      <button
        type="button"
        className="spotlight-open"
        aria-label={topic ? t("Отвори лаба") + " · " + topic.name : undefined}
        onClick={() => go("labs", topic?.id)}
      >
        <FlaskConical size={17} aria-hidden="true" />
        {t(topic ? "Отвори лаба" : "Към лабовете")}
        <ArrowRight size={16} aria-hidden="true" />
      </button>
    </section>
  );
}
