"use client";

import type { ReactNode } from "react";
import { type Card } from "@/domain/workspace/catalog";
import { parseTopic, labActivity, activityTab } from "@/domain/labs/labTree";
import { Topics } from "./Topics";
import { StudioPage } from "./studio/StudioEntry";
import { TopicPage } from "./TopicPage";
import { Library } from "./Library";
import type { Context } from "../workspace/context";

type Props = { ctx: Context };

export function LabLibrary({
  ctx,
  detail,
  tile,
  renderCard,
}: Props & {
  detail: string;
  tile: (card: Card) => ReactNode;
  renderCard: (card: Card) => ReactNode;
}) {
  const { id, tab } = parseTopic(detail);
  const lab = ctx.labs.byLab.get(detail);
  if (lab) return <Topics ctx={ctx} lab={lab} />;
  const card = labActivity(ctx.labs, detail);
  const studio =
    detail === "studio" ||
    detail.startsWith("studio-") ||
    (card?.type === "simulator" && !detail.startsWith("info-"));
  const topic = card ? ctx.labs.topicOf(card) : ctx.labs.byTopic.get(id);
  const body = studio ? <StudioPage ctx={ctx} detail={detail} /> : card ? renderCard(card) : null;
  if (topic)
    return (
      <TopicPage
        key={topic.id}
        tab={card ? activityTab(card) : tab}
        ctx={ctx}
        topic={topic}
        tile={tile}
      >
        {body}
      </TopicPage>
    );
  return body ?? <Library ctx={ctx} />;
}
