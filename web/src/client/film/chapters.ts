import type { Language } from "@/shared/languages";
import times from "./chapters.json";

/** What the recording shows, in order. `name` puts the chapter on the timeline. */
export const chapters = [
  { id: "intro", text: "Истинският сайт, от първата цел до готовия проект." },
  { id: "goal", name: "Цел", text: "Започваш с цел." },
  { id: "learning", name: "Обучение", text: "Разделяш я на теми и учиш стъпка по стъпка." },
  { id: "lab", name: "Лаб", text: "Описваш на AI какво искаш да разбереш и експериментираш с готовия лаб." },
  { id: "note", name: "Бележка", text: "Записваш какво разбра. Бележката остава свързана с лаба." },
  { id: "project", name: "Проект", text: "Прилагаш наученото в проект." },
  { id: "finale", text: "Началната страница пази докъде си стигнал." },
] as const;

export type Shape = "wide" | "tall";
export const fileOf = (language: Language, shape: Shape) => `/film/${language}-${shape}`;

/** The chapters of one recording with their start and length in seconds. `record.mjs` writes the times. */
export function timeline(language: Language, shape: Shape) {
  const at = times[`${language}-${shape}`];
  return {
    total: at.end,
    parts: chapters.map((chapter, i) => {
      const next = chapters[i + 1];
      return { ...chapter, start: at[chapter.id], length: (next ? at[next.id] : at.end) - at[chapter.id] };
    }),
  };
}
