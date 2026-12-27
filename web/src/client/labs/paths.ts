import { t as uiText } from "../i18n";
import type { LabIndex } from "@/shared/labs/labTree";
import type { Card } from "@/shared/workspace/catalog";

export function studioPath(card?: Card, canvas?: string) {
  return card ? "studio-" + card.id + (canvas ? "~" + canvas : "") : "studio";
}

export type TopicTab = "overview" | "theory" | "simulation" | "exercise";
export function topicPath(id: string, tab: TopicTab = "theory") {
  return tab === "theory" ? id : id + "~" + tab;
}
export function activityTab(c: Card) {
  return c.type === "exercise" ? "exercise" : "simulation";
}
export function parseTopic(path: string) {
  const [id, suffix] = path.split("~");
  const tab: TopicTab = suffix === "overview" || suffix === "simulation" || suffix === "exercise" ? suffix : "theory";
  return { id, tab };
}

export function supportsStudio(c: Card) {
  return c.type === "simulator" || c.type === "experiment";
}

// The same route can be opened from a tab, search, a pin, or a saved canvas link.
export function labActivity(labs: LabIndex, detail: string) {
  const [route] = detail.split("~");
  if (route === "studio") return labs.activities.find(supportsStudio);
  const id = route.replace(/^(studio-|info-)/, "");
  return labs.activities.find((c) => c.id === id);
}

export function labLocation(labs: LabIndex, detail: string) {
  const { id } = parseTopic(detail);
  const current = labs.byLab.get(id) || labs.byTopic.get(id) || labActivity(labs, detail);
  if (current?.kind === "card") {
    const topic = labs.topicOf(current);
    if (topic)
      return {
        current,
        back: topicPath(topic.id, activityTab(current)),
        label: uiText(current.type === "exercise" ? "Упражнения" : "AI визуализации") + " · " + topic.name,
      };
  }
  if (current?.kind === "topic") {
    const lab = labs.labOf(current);
    if (lab?.created) return { current, back: lab.id, label: lab.name };
  }
  return { current, back: "", label: uiText("Лабове") };
}
