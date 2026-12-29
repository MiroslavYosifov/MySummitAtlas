import type { Language } from "@/shared/languages";
import { courseFields, goalFields, labFields, noteFields, orbits, projectFields } from "../../tutorial/mars/records";
import { flightModel } from "../../tutorial/mars/orbit";

/** The film in order. Everything on the screen is computed from the time, so it can be rewound freely. */
export const chapters = [
  { id: "intro", length: 4 },
  { id: "goal", length: 6.5, name: "Цел", text: "Започваш с цел." },
  { id: "learning", length: 7, name: "Обучение", text: "Разделяш я на теми и учиш стъпка по стъпка." },
  { id: "lab", length: 10, name: "Лаб", text: "Проверяваш идеята в лаб. Избери ден и изстреляй кораба." },
  { id: "note", length: 6.5, name: "Бележка", text: "Записваш какво разбра. Бележката остава свързана с лаба." },
  { id: "project", length: 7, name: "Проект", text: "Прилагаш наученото в проект." },
  { id: "finale", length: 5 },
] as const;
export type Chapter = (typeof chapters)[number]["id"];

const order = chapters.map((c) => c.id);
export const starts = chapters.map((_, i) => chapters.slice(0, i).reduce((sum, c) => sum + c.length, 0));
export const total = chapters.reduce((sum, c) => sum + c.length, 0);

export const indexAt = (time: number) => starts.findLastIndex((start) => time >= start);
export const startOf = (id: Chapter) => starts[order.indexOf(id)];
/** Seconds since the chapter began. Negative before it. */
export const since = (id: Chapter, time: number) => time - startOf(id);
/** A moment when the chapter shows all of its content. */
export const settled = (i: number) => (i === chapters.length - 1 ? total : starts[i] + chapters[i].length - 0.6);

/** Goes smoothly from 0 to 1 between two moments. */
export function ease(x: number, from: number, to: number) {
  const n = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return n * n * (3 - 2 * n);
}
/** How visible the chapter is. */
export function presence(id: Chapter, time: number) {
  const s = since(id, time);
  const { length } = chapters[order.indexOf(id)];
  return (id === "intro" ? 1 : ease(s, 0.2, 0.9)) * (id === "finale" ? 1 : 1 - ease(s, length - 0.5, length));
}
export const typed = (text: string, seconds: number, speed: number) => text.slice(0, Math.max(0, Math.round(seconds * speed)));

export const model = flightModel();
export const lastDay = 400;
export const goodDay = Math.round(model.windowAfter(0));
const firstDay = 60;

export type Flight = { launch: number; /** Share of the flight that has passed. */ part: number };
/** The launch that the film shows if nobody takes over. */
export function filmFlight(time: number): Flight {
  const s = since("lab", time);
  return {
    launch: firstDay + (goodDay - firstDay) * ease(s, 1.9, 3.6),
    part: Math.min(1, Math.max(0, (s - 4.4) / 4)),
  };
}
export const hits = (launch: number) => Math.abs(model.miss(launch)) <= model.tolerance;

/** The same records that the introduction creates in a new account. */
export function story(language: Language) {
  const course = courseFields(language), note = noteFields(language), lines = note.details.split("\n");
  const project = projectFields(language, { studied: true, simulated: true, noted: true });
  return {
    goal: goalFields(language),
    course: course.name!,
    topics: course.lessons!.filter((lesson) => !lesson.parentId).map((lesson) => lesson.name),
    topic: course.lessons!.find((lesson) => lesson.id === orbits)!.name,
    lab: labFields(language).name,
    note: { name: note.name, idea: lines[2], points: lines.filter((l) => l.startsWith("- ")).map((l) => l.slice(2)).slice(0, 3) },
    project: { name: project.name!, tasks: project.todos!.slice(0, 5).map((task) => task.title) },
  };
}
export type Story = ReturnType<typeof story>;
