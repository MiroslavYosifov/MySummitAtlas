"use client";

import { NotebookPen, SquareCheck } from "lucide-react";
import type { Topic } from "@/shared/labs/labTree";
import { linked } from "@/shared/workspace/catalog";
import type { Context } from "../core/context";
import { effectiveGraph } from "../core/relations";
import { t as uiText } from "../i18n";
import { ResourceActions } from "../resources/ResourceActions";
import { linkedLessons } from "./LabStatus";
import { LabThumbnail } from "./LabThumbnail";

export function LabCards({ ctx, labs }: { ctx: Context; labs: Topic[] }) {
  const lessons = linkedLessons(ctx);
  const graph = effectiveGraph(ctx);
  const resources = new Map(
    ctx.cards.filter((c) => c.type === "note" || c.type === "exercise").map((c) => [c.id, c]),
  );
  return (
    <div className="lab-cards">
      {labs.map((topic) => {
        const cards = ctx.labs.items(topic.id).map((item) => item.id);
        const binary = cards.includes("card-summit-switches");
        const lesson = lessons.get(topic.id);
        const records = linked(graph, topic.id).flatMap((id) => resources.get(id) ?? []);
        return (
          <article key={topic.id} className="lab-card">
            <button
              className="lab-open"
              aria-label={uiText("Отвори лаб · ") + topic.name}
              onClick={() => ctx.go("labs", topic.id)}
            >
              <LabThumbnail binary={binary} topicId={topic.id} cards={cards} />
              <span className="lab-caption">
                <strong>{topic.created ? topic.name : uiText(topic.name)}</strong>
                <span>
                  {lesson ? uiText("Към темата") + " „" + lesson.name + "“" : uiText("Без връзка с тема")}
                </span>
              </span>
            </button>
            {records.length > 0 && (
              <div className="lab-resources">
                {records.map((c) => (
                  <button key={c.id} onClick={() => ctx.go("knowledge", c.id)}>
                    {c.type === "note" ? <NotebookPen size={16} /> : <SquareCheck size={16} />}
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
            )}
            <ResourceActions ctx={ctx} item={topic} />
          </article>
        );
      })}
    </div>
  );
}
