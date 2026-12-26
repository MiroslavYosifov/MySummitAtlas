import { uiLocale, type Language } from "@/i18n";
import { plannerPath } from "../routes";
import { spaceDefaults, type Extra, type Graph, type ExtraModal, type OrderKey } from "./catalog";
import type { Snapshot, Stage, Level, Task, Plan } from "../plan/model";
export const tones = ["violet", "teal", "orange", "blue", "pink", "slate"] as const;
export const symbols = [
  "network",
  "braces",
  "cpu",
  "book",
  "data",
  "layers",
  "math",
  "screen",
] as const;
export const badges = [
  "globe",
  "sim",
  "hardware",
  "github",
  "figma",
  "leetcode",
  "mdnwebdocs",
  "youtube",
  "codepen",
  "react",
  "typescript",
  "freecodecamp",
] as const;
export type Tone = (typeof tones)[number];
export type SymbolName = (typeof symbols)[number];
export type Badge = (typeof badges)[number];
export type AppLink = {
  glyph?: string;
  kind: "app";
  id: string;
  name: string;
  url: string;
  group: string;
  icon: Badge;
  tone: Tone;
  star: boolean;
};
export type Todo = Partial<
  Pick<Task, "notes" | "milestone" | "decision" | "steps" | "area" | "cover">
> & {
  lessonRef?: string;
  repeat?: "daily" | "weekly" | "monthly";
  depends?: string;
  id: string;
  title: string;
  summary: string;
  status: Stage;
  priority: Level;
  date: string;
};
export type Planning = Pick<Plan, "milestones" | "decisions" | "nextMilestone" | "nextDecision">;
export type Project = {
  planning?: Planning;
  requires?: string;
  kind: "project";
  group?: string;
  id: string;
  name: string;
  details: string;
  url: string;
  date: string;
  tone: Tone;
  todos: Todo[];
  pin: boolean;
  archived: boolean;
};
export type Lesson = {
  description?: string;
  priority?: Level;
  links?: string[];
  hiddenLinks?: string[];
  module?: string;
  prereq?: string;
  progress?: boolean[];
  question?: string;
  answer?: string;
  next?: number;
  level?: number;
  history?: { time: number; result: string }[];
  id: string;
  name: string;
  done: boolean;
};
export type Course = {
  kind: "course";
  group?: string;
  id: string;
  name: string;
  details: string;
  url: string;
  tone: Tone;
  symbol: SymbolName;
  lessons: Lesson[];
  pin: boolean;
};
export type Preferences = {
  kind: "profile";
  id: "profile";
  name: string;
  simPin: boolean;
  external: boolean;
  accent?: Tone;
  theme?: "auto" | "dark" | "light";
  language?: Language;
  compact?: boolean;
  hideHero?: boolean;
  start?: string;
  order?: Partial<Record<OrderKey, string[]>>;
};
export type Entry =
  | import("../labs/labTree").LabNode
  | AppLink
  | Project
  | Course
  | Preferences
  | Extra
  | Graph;
export type Store = { items: Entry[]; versions: Record<string, number> };
export type Workspace = { account?: string; library: Store; snapshot: Snapshot };
export type WorkTask = Todo & { project: string };
export const simID = "project-sim";
export const simAppID = "app-sim";
export const stageBG: Record<Stage, string> = {
  Backlog: "За по-късно",
  "To do": "Предстои",
  "In progress": "В ход",
  Done: "Готово",
};
export const priorityBG: Record<Level, string> = { High: "Висок", Medium: "Среден", Low: "Нисък" };
export const groupNames = ["Разработка", "Обучение", "Дизайн", "Продуктивност", "Други"];
export const pageNames = {
  home: "Начало",
  apps: "Приложения",
  projects: "Проекти",
  tasks: "Моите задачи",
  learning: "Learning",
  engineering: "Engineering",
  knowledge: "Knowledge Base",
  labs: "Labs",
  personal: "Personal",
  boards: "Моите табла",
  categories: "Категории",
};
export type Page = keyof typeof pageNames;
export function normalizeLink(s: string) {
  const v = s.trim();
  if (!v) return "";
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : "https://" + v);
    return url.protocol === "https:" && url.hostname && !url.username && !url.password
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}
export const idFor = (prefix: string) => prefix + "-" + crypto.randomUUID();
export function totals(items: { done: boolean }[]) {
  const done = items.reduce((n, x) => n + Number(x.done), 0),
    total = items.length;
  return { done, total, percent: total ? Math.round((done * 100) / total) : 0 };
}
export const projectStats = (todos: Todo[]) =>
  totals(todos.map((t) => ({ done: t.status === "Done" })));
export function simProject({ plan }: Snapshot, pin: boolean): Project {
  return {
    kind: "project",
    id: simID,
    name: plan.name,
    details: plan.summary,
    url: "",
    planning: {
      milestones: plan.milestones,
      decisions: plan.decisions,
      nextMilestone: plan.nextMilestone,
      nextDecision: plan.nextDecision,
    },
    date: "",
    pin,
    archived: false,
    tone: "blue",
    todos: plan.tasks.map((t) => ({
      id: String(t.id),
      milestone: t.milestone,
      decision: t.decision,
      steps: t.steps,
      area: t.area,
      cover: t.cover,
      ...(t.lessonRef ? { lessonRef: t.lessonRef } : {}),
      ...(t.repeat ? { repeat: t.repeat } : {}),
      ...(t.depends ? { depends: t.depends } : {}),
      title: t.title,
      summary: t.summary,
      status: t.status,
      priority: t.priority,
      date: t.date,
    })),
  };
}
export function displayDate(d: string) {
  return d
    ? new Date(d + "T12:00:00").toLocaleDateString(uiLocale(), {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";
}
export const starterApp = (
  id: string,
  name: string,
  url: string,
  icon: Badge,
  group: string,
  star = false,
): AppLink => ({ kind: "app", id: "app-" + id, name, url, icon, group, star, tone: "violet" });
export function defaults(name: string): Entry[] {
  function course(
    key: string,
    title: string,
    tone: Tone,
    symbol: SymbolName,
    reviewed: number,
    lessons: string[],
    url: string,
    pin = false,
  ): Course {
    return {
      kind: "course",
      id: "course-" + key,
      name: title,
      symbol,
      tone,
      url,
      pin,
      details: "",
      lessons: lessons.map((n, i) => ({ id: key + "-" + i, name: n, done: i < reviewed })),
    };
  }
  return [
    { kind: "profile", id: "profile", name, simPin: true, external: true },

    starterApp(
      "hardware-lab",
      "Hardware Lab",
      "https://hardware-lab-jt0w.onrender.com/#/en",
      "hardware",
      "Обучение",
      true,
    ),
    starterApp("github", "GitHub", "https://github.com/", "github", "Разработка", true),
    starterApp("figma", "Figma", "https://www.figma.com/", "figma", "Дизайн", true),
    starterApp("leetcode", "LeetCode", "https://leetcode.com/", "leetcode", "Обучение", true),
    starterApp(
      "mdn",
      "MDN Web Docs",
      "https://developer.mozilla.org/",
      "mdnwebdocs",
      "Разработка",
      true,
    ),
    starterApp("react", "React", "https://react.dev/", "react", "Разработка"),
    starterApp(
      "typescript",
      "TypeScript",
      "https://www.typescriptlang.org/docs/",
      "typescript",
      "Разработка",
    ),
    starterApp("codepen", "CodePen", "https://codepen.io/", "codepen", "Дизайн"),
    starterApp(
      "freecodecamp",
      "freeCodeCamp",
      "https://www.freecodecamp.org/",
      "freecodecamp",
      "Обучение",
    ),
    starterApp("youtube", "YouTube", "https://www.youtube.com/", "youtube", "Други"),
    course(
      "system",
      "System Design",
      "violet",
      "network",
      4,
      [
        "Транзакции и изолация",
        "Идемпотентност и повторни заявки",
        "Transactional outbox и възстановяване",
        "Event log и checkpoints",
        "Разпределяне на данни и sharding",
        "Кеширане и инвалидация",
        "Наблюдаемост и метрики",
        "Репликация и консистентност",
      ],
      "https://github.com/donnemartin/system-design-primer",
      true,
    ),
    course(
      "algo",
      "Алгоритми и структури от данни",
      "teal",
      "braces",
      3,
      [
        "Битови операции и XOR",
        "Хеширане и разпределяне на ключове",
        "Броене на комбинации",
        "Асимптотична сложност",
        "Рекурсия",
        "Графи и обхождания",
        "Динамично програмиране",
        "Префиксни дървета",
        "Монотонен стек",
      ],
      "https://leetcode.com/problemset/",
      true,
    ),
    course(
      "hardware",
      "Компютърен хардуер",
      "orange",
      "cpu",
      2,
      [
        "Битове и регистри",
        "Логически елементи и суматори",
        "Процесорен конвейер",
        "Кеш и памет",
        "RAM и закъснения",
        "SSD и NVMe",
        "Графичен конвейер",
      ],
      "",
    ),
    ...spaceDefaults(),
  ];
}
// v12 and earlier saved the built-in SimPlan favorite with the old root URL.
export function canonicalEntry(entry: Entry): Entry {
  return entry.kind === "app" &&
    entry.id === simAppID &&
    (entry.url === "/" || entry.url === "/simulator-editor")
    ? { ...entry, url: plannerPath }
    : entry;
}
export function materialize(
  name: string,
  rows: { key: string; version: number; data: string | null }[],
): Store {
  const items = new Map(defaults(name).map((e) => [e.id, e]));
  const versions: Record<string, number> = {};
  for (const row of rows) {
    versions[row.key] = row.version;
    if (row.key === simAppID) continue;
    if (row.data === null) items.delete(row.key);
    else items.set(row.key, canonicalEntry(JSON.parse(row.data)));
  }
  return { items: Array.from(items.values()), versions };
}
export type Modal =
  | ExtraModal
  | { type: "app"; entry: AppLink }
  | { type: "planning"; project: Project; kind: "milestone" | "decision" | "title"; id?: number }
  | { type: "project"; entry: Project }
  | { type: "course"; entry: Course }
  | { type: "task"; entry: WorkTask }
  | { type: "settings" }
  | { type: "search" }
  | { type: "favorites" }
  | { type: "pins" };
