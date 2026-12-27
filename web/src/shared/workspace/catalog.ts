import type { Tone, Lesson, Course } from "./model";
export const spaces = ["engineering", "learning", "knowledge", "labs", "personal"] as const;
export const visibleSpaces = ["learning", "labs", "knowledge", "engineering", "personal"] as const;
export type Space = (typeof visibleSpaces)[number];
export const groups = {
  engineering: ["decision", "doc"],
  knowledge: ["sheet", "note", "book", "resource"],
  labs: ["simulator", "experiment", "exercise"],
  personal: ["goal", "plan", "application"],
} as const;
export const kinds = [
  "decision",
  "doc",
  "sheet",
  "note",
  "book",
  "resource",
  "simulator",
  "experiment",
  "exercise",
  "goal",
  "plan",
  "application",
] as const;
export type Kind = (typeof kinds)[number];
export const labels: Record<Kind, [string, string, string, Tone]> = {
  decision: ["Архитектурни решения", "Решение", "Ново решение", "blue"],
  doc: ["Документация", "Документ", "Нов документ", "blue"],
  sheet: ["Cheat Sheets", "Cheat Sheet", "Нов Cheat Sheet", "orange"],
  note: ["Бележки", "Бележка", "Нова бележка", "violet"],
  book: ["Книги", "Книга", "Нова книга", "pink"],
  resource: ["Ресурси", "Ресурс", "Нов ресурс", "blue"],
  simulator: ["Симулации", "Симулация", "Нова симулация", "teal"],
  experiment: ["Експерименти", "Експеримент", "Нов експеримент", "blue"],
  exercise: ["Упражнения", "Упражнение", "Ново упражнение", "violet"],
  goal: ["Цели", "Цел", "Нова цел", "teal"],
  plan: ["Планове", "План", "Нов план", "orange"],
  application: ["Магистратура", "Кандидатура", "Нова кандидатура", "pink"],
};
export function parent(type: Kind) {
  return (Object.keys(groups) as Array<keyof typeof groups>).find((k) =>
    (groups[k] as readonly Kind[]).includes(type),
  )!;
}
export const statuses: Partial<Record<Kind, string[]>> = {
  decision: ["Предложено", "Прието", "Отхвърлено", "Заменено"],
  book: ["За четене", "Чета", "Прочетена"],
  goal: ["Предстои", "В ход", "Готово"],
  plan: ["Предстои", "В ход", "Готово"],
  application: ["Подготовка", "В ход", "Подадена", "Приета", "Приключена"],
  exercise: ["Предстои", "В ход", "Готово"],
};
export const questionTypes = ["single", "multiple", "boolean", "open", "gaps", "number", "code", "pairs", "order", "flash"] as const;
export type QuestionType = typeof questionTypes[number];
export type QuestionOptions = {
  format?: QuestionType;
  options?: string[];
  hint?: string;
  explanation?: string;
  tolerance?: number;
  unit?: string;
};
export type Question = { question: string; answer: string } & QuestionOptions;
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
export type Card = {
  projectId?: string;
  moreQuestions?: Question[];
  firstQuestion?: QuestionOptions;
  exerciseMode?: typeof exerciseModes[number];
  shuffle?: boolean;
  results?: ("correct" | "wrong" | "answered" | null)[];
  topicId?: string;
  tags?: string[];
  lessonRef?: string;
  requires?: string;
  id: string;
  kind: "card";
  type: Kind;
  name: string;
  tone: Tone;
  pin: boolean;
  group: string;
  details: string;
  extra: string;
  url: string;
  date: string;
  steps: Lesson[];
  status: number;
};
export type Category = { parent?: string; kind: "category"; id: string; name: string; tone: Tone };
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
export type Widget = {
  id: string;
  type: WidgetType;
  name: string;
  wide: boolean;
  height?: number;
  tone: Tone;
  source: string;
  filter: string;
  ids: string[];
  details: string;
  steps: Lesson[];
  date: string;
  value: number;
  target: number;
};
export type Board = {
  kind: "board";
  id: string;
  name: string;
  tone: Tone;
  pin: boolean;
  widgets: Widget[];
};
export type Graph = { kind: "graph"; id: "graph-links"; pairs: [string, string][]; detached?: [string, string][] };
export type Extra = Board | Category | Card;
export type OrderKey =
  | "apps"
  | "pins"
  | "courses"
  | "spaces"
  | "cards"
  | "boards"
  | "categories"
  | "projects";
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
    tone: labels[type][3],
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
      "card-format",
      "decision",
      "Запис на симулациите",
      "Как да се върнем към произволен кадър, без да пазим пълното състояние на всеки кадър?",
      "Сравни пълен запис с периодични снимки на състоянието и журнал на събитията. Вторият подход изисква детерминистично преиграване. Провери времето за превъртане и размера на записа в Storage lab.",
    ),
    card(
      "card-replay",
      "doc",
      "Simulation Editor · Replay",
      "Възстановяване на сцена от избран кадър",
      "1. Намери последната снимка на състоянието преди избрания кадър.\n2. Възстанови състоянието на сцената и генератора на случайни числа.\n3. Изпълни събитията по ред до желания кадър.\n4. Сравни резултата с непрекъснатото изпълнение.\n5. При редакция запази нов клон, за да остане оригиналният запис непроменен.",
    ),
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
    card(
      "card-masters",
      "application",
      "Магистратура в Южна Корея",
      "Редактируем план за подготовка. Провери точните документи и срокове за всяка програма.",
      "",
      [
        "Избери университети и специалности",
        "Провери езика на преподаване и изискванията",
        "Сравни сроковете и възможностите за стипендия",
        "Подготви дипломата и академичната справка",
        "Провери кои преводи и заверки са нужни",
        "Подготви мотивационно писмо и учебен план",
        "Провери препоръките и приложенията",
        "Подай документите и запази потвърждението",
      ],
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
          ids: ["project-sim", "card-git", "card-masters", "app-hardware-lab"],
        },
        { ...widget("widget-agenda", "agenda"), tone: "pink" },
      ],
    },
    {
      id: "graph-links",
      kind: "graph",
      pairs: [
        ["project-sim", "card-replay"],
        ["project-sim", "card-format"],
        ["card-format", "course-system"],
        ["card-replay", "card-format"],
        ["card-gates", "course-hardware"],
        ["course-hardware", "app-hardware-lab"],
        ["course-hardware", "card-bits"],
        ["card-bits", "course-math"],
        ["card-xor", "course-algo"],
        ["card-ddia", "course-system"],
        ["card-masters", "course-math"],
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
