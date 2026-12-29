"use client";

import { FlaskConical, ChevronRight } from "lucide-react";
import type { Context } from "../core/context";
import { type Lab, type Topic, type LabNode } from "@/shared/labs/labTree";
import { topicPath, activityTab } from "../core/labPaths";
import type { Card } from "@/shared/workspace/catalog";
import { t as uiText } from "../i18n";

export function LabTrail({
  ctx,
  lab,
  topic,
  activity,
}: {
  ctx: Context;
  lab?: Lab;
  topic?: Topic;
  activity?: Card;
}) {
  const t = topic || (activity && ctx.labs.topicOf(activity));
  const l = lab || (t && ctx.labs.labOf(t));
  const nodes = [t && !l?.created ? undefined : l, t].filter((x): x is LabNode => !!x);
  return (
    <nav className="lb-trail" aria-label={uiText("Път в Labs")}>
      <button onClick={() => ctx.go("labs")}>
        <FlaskConical size={15} />
        {uiText("Лабове")}
      </button>
      {nodes.map((x, i) => (
        <span key={x.id}>
          <ChevronRight size={14} />
          {i < nodes.length - 1 || activity ? (
            <button
              onClick={() =>
                ctx.go(
                  "labs",
                  activity && x.kind === "topic" ? topicPath(x.id, activityTab(activity)) : x.id,
                )
              }
            >
              {x.created?x.name:uiText(x.name)}
            </button>
          ) : (
            <b aria-current="page">{x.created?x.name:uiText(x.name)}</b>
          )}
        </span>
      ))}
    </nav>
  );
}
