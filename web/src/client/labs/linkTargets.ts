import { BookOpen, FlaskConical, Folder } from "lucide-react";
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
  const topics = ctx.labs.topics;
  function folderName(id: string) {
    const folder = ctx.labs.byLab.get(id);
    return folder?.created ? folder.name : undefined;
  }
  return [
    ...topics.map((x) => ({
      ...common,
      id: x.id,
      name: x.created ? x.name : t(x.name),
      icon: FlaskConical,
      lessonRef: x.lessonRef,
      label: [t("Цял лаб"), folderName(x.labId)].filter(Boolean).join(" · "),
      run: () => ctx.go("labs", topicPath(x.id, "overview")),
    })),
    ...topics.map((x) => ({
      ...common,
      id: x.id.replace(/^topic-/, "read-"),
      name: x.created ? x.name : t(x.name),
      icon: BookOpen,
      label: [t("Теория"), folderName(x.labId)].filter(Boolean).join(" · "),
      run: () => ctx.go("labs", x.id),
    })),
    ...ctx.labs.labs
      .filter((x) => x.created)
      .map((x) => ({
        ...common,
        id: x.id,
        name: x.created ? x.name : t(x.name),
        icon: Folder,
        label: t("Папка с лабове"),
        run: () => ctx.go("labs", x.id),
      })),
  ];
}

export function recordLabel(ctx: Context, card: Card) {
  const title = t(labels[card.type][1]);
  return [title, card.topicId && ctx.labs.byTopic.get(card.topicId)?.name].filter(Boolean).join(" · ");
}
