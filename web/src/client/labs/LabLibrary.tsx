"use client";

import type { ReactNode } from "react";
import { type Card } from "@/shared/workspace/catalog";
import { defaultFolder } from "../core/folders";
import { parseTopic, labActivity } from "../core/labPaths";
import { TopicPage } from "./TopicPage";
import { Library } from "./Library";
import type { Context } from "../core/context";

type Props = { ctx: Context };

export function LabLibrary({
  ctx,
  detail,
  renderCard,
}: Props & {
  detail: string;
  renderCard: (card: Card) => ReactNode;
}) {
  const { id } = parseTopic(detail);
  const lab = ctx.labs.byLab.get(detail);
  if (lab?.created) return <Library ctx={ctx} folder={lab} />;
  // The virtual lab of older records is the default folder too.
  if (lab || detail === defaultFolder.id) return <Library ctx={ctx} unfiled />;
  const card = labActivity(ctx.labs, detail);
  const topic = card ? ctx.labs.topicOf(card) : ctx.labs.byTopic.get(id);
  if (topic) return <TopicPage key={topic.id} ctx={ctx} topic={topic} selected={card} detail={detail} />;
  const legacy = ctx.cards.find((c) => c.type === "exercise" && c.id === id);
  return legacy ? (
    renderCard(legacy)
  ) : (
    <Library ctx={ctx} byFolder={detail === "folders" || detail.startsWith("lab-")} />
  );
}
