import type { Tone, Course } from "./model";
import type { Board, Widget } from "../records/board";
import type { Card, Question } from "../records/card";
import type { Category, Folder, Graph } from "../records/collections";
import type { Preferences } from "../records/profile";

// The types come from the schemas in records/, so a field is described once.
export type { Board, Card, Category, Folder, Graph, Question, Widget };
export type { QuestionOptions } from "../records/card";

export const spaces = ["engineering", "learning", "knowledge", "labs", "personal"] as const;
export const visibleSpaces = ["learning", "labs", "knowledge", "engineering", "personal"] as const;
export type Space = (typeof visibleSpaces)[number];
type CardKind = {
  /** The section that lists these cards. */
  space: "engineering" | "knowledge" | "labs" | "personal";
  /** Name of the list, of one card, and of the button that adds one. */
  names: [plural: string, single: string, create: string];
  tone: Tone;
  /** Colour of a new card, when it differs from the colour of its type. */
  newTone?: Tone;
  statuses?: string[];
  /** Progress is tracked with steps. */
  checklist?: boolean;
};
const defineKinds = <K extends string>(kinds: Record<K, CardKind>): Record<K, CardKind> => kinds;

/** Every type of card. The order is the order in lists. */
export const cardKinds = defineKinds({
  decision: {
    space: "engineering",
    names: ["Архитектурни решения", "Решение", "Ново решение"],
    tone: "blue",
    statuses: ["Предложено", "Прието", "Отхвърлено", "Заменено"],
  },
  doc: { space: "engineering", names: ["Документация", "Документ", "Нов документ"], tone: "blue" },
  sheet: { space: "knowledge", names: ["Справочници", "Справочник", "Нов справочник"], tone: "orange", newTone: "teal" },
  note: { space: "knowledge", names: ["Бележки", "Бележка", "Нова бележка"], tone: "violet", newTone: "orange" },
  book: {
    space: "knowledge",
    names: ["Книги", "Книга", "Нова книга"],
    tone: "pink",
    statuses: ["За четене", "Чета", "Прочетена"],
  },
  resource: { space: "knowledge", names: ["Ресурси", "Ресурс", "Нов ресурс"], tone: "blue" },
  simulator: { space: "labs", names: ["AI визуализации", "AI визуализация", "Нова AI визуализация"], tone: "teal" },
  experiment: { space: "labs", names: ["Експерименти", "Експеримент", "Нов експеримент"], tone: "blue" },
  exercise: {
    space: "knowledge",
    names: ["Упражнения", "Упражнение", "Ново упражнение"],
    tone: "violet",
    statuses: ["Предстои", "В ход", "Готово"],
    checklist: true,
  },
  goal: {
    space: "personal",
    names: ["Цели", "Цел", "Нова цел"],
    tone: "teal",
    statuses: ["Предстои", "В ход", "Готово"],
    checklist: true,
  },
  plan: {
    space: "personal",
    names: ["Планове", "План", "Нов план"],
    tone: "orange",
    statuses: ["Предстои", "В ход", "Готово"],
    checklist: true,
  },
  application: {
    space: "personal",
    names: ["Магистратура", "Кандидатура", "Нова кандидатура"],
    tone: "pink",
    statuses: ["Подготовка", "В ход", "Подадена", "Приета", "Приключена"],
  },
});
export type Kind = keyof typeof cardKinds;
export const kinds = Object.keys(cardKinds) as [Kind, ...Kind[]];

const perKind = <T>(value: (kind: CardKind) => T) =>
  Object.fromEntries(kinds.map((k) => [k, value(cardKinds[k])])) as Record<Kind, T>;
const inSpace = (space: CardKind["space"]) => kinds.filter((k) => cardKinds[k].space === space);

export const groups: Record<CardKind["space"], Kind[]> = {
  engineering: inSpace("engineering"),
  knowledge: inSpace("knowledge"),
  labs: inSpace("labs"),
  personal: inSpace("personal"),
};
export const labels = perKind(({ names, tone }): [string, string, string, Tone] => [...names, tone]);
export const statuses = perKind((kind) => kind.statuses);
export const parent = (type: Kind) => cardKinds[type].space;
export const hasChecklist = (type: Kind) => !!cardKinds[type].checklist;
export const questionTypes = ["single", "multiple", "boolean", "open", "gaps", "number", "code", "pairs", "order", "flash"] as const;
export type QuestionType = typeof questionTypes[number];
export const exerciseModes = ["practice", "test", "cards"] as const;
export const questionLimit = 100;
export const questionTextLimit = 120000;
export function questionTextSize(rows: Question[]) {
  return rows.reduce(
    (sum, q) =>
      sum + q.question.length + q.answer.length + (q.hint?.length ?? 0) +
      (q.explanation?.length ?? 0) + (q.options?.join("").length ?? 0),
    0,
  );
}
export const bookCovers = ["wine", "rose", "brick", "mustard", "forest", "petrol", "sky", "night", "plum", "graphite"] as const;
export type BookCover = typeof bookCovers[number];
export const resourceKinds = {
  docs: "Документация",
  article: "Статия",
  video: "Видео",
  course: "Курс",
  tool: "Инструмент",
  other: "Друго",
} as const;
export const reviewStates = { todo: "За преглед", doing: "Преглеждам", done: "Прегледан" } as const;
export const difficulties = { easy: "Лесно", medium: "Средно", hard: "Трудно" } as const;
export const repeats = { daily: "Всеки ден", weekly: "Всяка седмица", monthly: "Всеки месец" } as const;
export const widgetTypes = [
  "tasks",
  "progress",
  "links",
  "note",
  "checklist",
  "date",
  "counter",
  "favorites",
  "collection",
  "agenda",
] as const;
export type WidgetType = (typeof widgetTypes)[number];
export const widgetNames: Record<WidgetType, string> = {
  tasks: "Задачи",
  progress: "Учебен прогрес",
  links: "Бързи връзки",
  note: "Бележка",
  checklist: "Списък",
  date: "Обратно броене",
  counter: "Брояч",
  favorites: "Любими приложения",
  collection: "Категория",
  agenda: "Предстоящи срокове",
};
export type Extra = Board | Category | Card;
export type OrderKey = keyof NonNullable<Preferences["order"]>;
export function widget(id: string, type: WidgetType): Widget {
  return {
    id,
    type,
    name: widgetNames[type],
    wide: false,
    tone: "violet",
    source: "",
    filter: "active",
    ids: [],
    details: "",
    steps: [],
    date: "",
    value: 0,
    target: 10,
  };
}
export function card(
  id: string,
  type: Kind,
  name = "",
  details = "",
  extra = "",
  steps: string[] = [],
): Card {
  return {
    id,
    kind: "card",
    type,
    name,
    details,
    extra,
    tone: cardKinds[type].newTone ?? cardKinds[type].tone,
    date: "",
    url: "",
    group: "",
    status: 0,
    pin: false,
    steps: steps.map((label, i) => ({ id: "step-" + i, name: label, done: false })),
  };
}
export function spaceDefaults(): (Extra | Graph | Course)[] {
  const math = [
    "Множества и логика",
    "Комбинаторика и вероятности",
    "Доказателства чрез индукция",
    "Графи и дървета",
    "Вектори и матрици",
    "Линейни преобразувания",
    "Разпределения и статистика",
  ];
  return [
    {
      kind: "course",
      id: "course-math",
      name: "Математика",
      details: "Основи за алгоритми, симулации и компютърни науки.",
      tone: "blue",
      symbol: "math",
      pin: false,
      url: "",
      lessons: math.map((name, i) => ({ id: "math-" + i, name, done: false })),
    },
    card(
      "card-git",
      "sheet",
      "Git & GitHub",
      "Промени, клонове и история",
      "git status --short\ngit diff\ngit diff --staged\ngit switch -c feature/replay\ngit log --oneline --graph --all",
    ),
    card(
      "card-sql",
      "sheet",
      "SQL & PostgreSQL",
      "Брой задачи по статус за даден проект",
      "SELECT status, COUNT(*) AS tasks\nFROM tasks\nWHERE project_id = $1\nGROUP BY status\nORDER BY tasks DESC;",
    ),
    card(
      "card-note",
      "note",
      "Идемпотентност",
      "При повторена заявка клиентът може да получи вече записания резултат. Съхранявай ключа, параметрите и резултата в рамките на една транзакция, когато всички промени са локални.",
    ),
    card("card-ddia", "book", "Designing Data-Intensive Applications", "Martin Kleppmann"),
    card("card-systems", "book", "Thinking in Systems", "Donella H. Meadows"),
    {
      ...card("card-mdn", "resource", "MDN Web Docs", "Справочник за HTML, CSS и JavaScript"),
      url: "https://developer.mozilla.org/",
    },
    card(
      "card-gates",
      "simulator",
      "Логически елементи",
      "Промени входовете A и B и проследи резултата в таблицата на истинност.",
    ),
    card(
      "card-bits",
      "experiment",
      "Битове и комбинации",
      "Сравни двоична и троична система. Как се променя броят на състоянията при още една позиция?",
    ),
    card(
      "card-xor",
      "exercise",
      "Намери единичното число",
      "Всяко число се среща два пъти с едно изключение. Кое е то в редицата 5, 6, 3, 5, 3?",
      "6",
      ["Реши задачата", "Обясни защо x XOR x = 0"],
    ),
    {
      kind: "board",
      id: "board-focus",
      name: "Моето табло",
      tone: "violet",
      pin: false,
      widgets: [
        {
          ...widget("widget-current", "tasks"),
          filter: "In progress",
          name: "Задачи в ход",
          tone: "blue",
        },
        { ...widget("widget-study", "progress"), tone: "teal" },
        {
          ...widget("widget-links", "links"),
          tone: "orange",
          ids: ["card-git", "app-hardware-lab"],
        },
        { ...widget("widget-agenda", "agenda"), tone: "pink" },
      ],
    },
    {
      id: "graph-links",
      kind: "graph",
      pairs: [
        ["card-gates", "course-hardware"],
        ["course-hardware", "app-hardware-lab"],
        ["course-hardware", "card-bits"],
        ["card-bits", "course-math"],
        ["card-xor", "course-algo"],
        ["card-ddia", "course-system"],
      ],
    },
  ];
}
export const taskId = (t: { project: string; id: string }) => "task:" + t.project + ":" + t.id;
export function linked(graph: Graph, id: string) {
  return graph.pairs.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
}
export function replaceLinks(graph: Graph, id: string, targets: string[]): Graph {
  return {
    ...graph,
    pairs: [
      ...graph.pairs.filter((p) => !p.includes(id)),
      ...Array.from(new Set(targets))
        .filter((t) => t !== id)
        .map((t): [string, string] => [id, t]),
    ],
  };
}
export function move<T>(items: T[], from: number, to: number) {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length || from === to) return items;
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
export function arrange<T extends { id: string }>(items: T[], order: string[] = []) {
  const pos = new Map(order.map((k, i) => [k, i]));
  return [...items].sort((a, b) => (pos.get(a.id) ?? Infinity) - (pos.get(b.id) ?? Infinity));
}
export const gateNames = ["AND", "OR", "XOR", "NAND", "NOR", "XNOR", "NOT"] as const;
export function output(g: (typeof gateNames)[number], a: number, b: number) {
  return {
    AND: a & b,
    OR: a | b,
    XOR: a ^ b,
    NAND: 1 - (a & b),
    NOR: 1 - (a | b),
    XNOR: 1 - (a ^ b),
    NOT: 1 - a,
  }[g];
}
