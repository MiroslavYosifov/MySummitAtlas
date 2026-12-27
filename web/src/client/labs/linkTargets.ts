import { BookOpen, FlaskConical, Folder } from "lucide-react";
import { looseTopic } from "@/shared/labs/labTree";
import { labels, type Card } from "@/shared/workspace/catalog";
import type { Context } from "../workspace/context";
import { topicPath } from "./paths";
import { t } from "../i18n";

// Topics are the tabbed lab workspaces. Their parent labs are collections.
export function labTargets(ctx: Context) {
  const common = {
    group: "",
    tone: "violet" as const,
    kind: "lab",
    selectable: true,
    date: "",
    lessonRef: undefined,
  };
  const topics = ctx.labs.topics.filter((x) => x.id !== looseTopic);
  return [
    ...topics.map((x) => ({
      ...common,
      id: x.id,
      name: x.name,
      icon: FlaskConical,
      lessonRef: x.lessonRef,
      label: [t("Цял лаб"), ctx.labs.labOf(x)?.name].filter(Boolean).join(" · "),
      run: () => ctx.go("labs", topicPath(x.id, "overview")),
    })),
    ...topics.map((x) => ({
      ...common,
      id: x.id.replace(/^topic-/, "read-"),
      name: x.name,
      icon: BookOpen,
      label: [t("Теория"), ctx.labs.labOf(x)?.name].filter(Boolean).join(" · "),
      run: () => ctx.go("labs", x.id),
    })),
    ...ctx.labs.labs.map((x) => ({
      ...common,
      id: x.id,
      name: x.name,
      icon: Folder,
      label: t("Папка с лабове"),
      run: () => ctx.go("labs", x.id),
    })),
  ];
}

export function recordLabel(ctx: Context, card: Card) {
  const title = t(labels[card.type][1]);
  return [title, card.topicId && ctx.labs.byTopic.get(card.topicId)?.name]
    .filter(Boolean)
    .join(" · ");
}
