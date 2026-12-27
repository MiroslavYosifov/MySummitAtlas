import type { Context } from "../workspace/context";
import type { Topic } from "@/shared/labs/labTree";
import { savedQuestions } from "../learning/questionRules";
import { t } from "../i18n";
import { effectiveGraph } from "../workspace/relations";
import { keyFor, studyPath } from "../learning/lessons";

export function linkedLessons(ctx: Context) {
  const map = new Map<string, { name: string; path: string }>();
  if (!ctx.courses?.length) return map;
  const lessons = new Map(
    ctx.courses.flatMap((c) =>
      c.lessons.map((l) => [keyFor(c, l), { name: l.name, path: studyPath(c.id, l.id) }] as const),
    ),
  );
  for (const [a, b] of effectiveGraph(ctx).pairs) {
    const first = lessons.get(a),
      second = lessons.get(b);
    if (first && !map.has(b)) map.set(b, first);
    if (second && !map.has(a)) map.set(a, second);
  }
  return map;
}
export function score(correct: number, total: number) {
  return t("{n} от {total}").replace("{n}", String(correct)).replace("{total}", String(total));
}
export function labStatus(ctx: Context, topic: Topic) {
  const items = ctx.labs.items(topic.id);
  const exercises = items.filter((c) => c.type === "exercise");
  const total = exercises.reduce((n, c) => n + savedQuestions(c).length, 0);
  const correct = exercises.reduce(
    (n, c) =>
      n +
      (c.exerciseMode === "test" && c.results?.includes(null)
        ? 0
        : c.results?.filter((r) => r === "correct").length || 0),
    0,
  );
  const pending = exercises.some(
    (c) => c.exerciseMode === "test" && c.results?.includes(null) && c.results.some(Boolean),
  );
  const started = exercises.some((c) => c.results?.some(Boolean));
  const ready = t("Готова"),
    empty = t("Предстои");
  return [
    {
      id: "theory",
      name: t("Теория"),
      value: topic.theory?.trim() ? ready : t("Чернова"),
      tone: topic.theory?.trim() ? "done" : "partial",
    },
    {
      id: "simulation",
      name: t("Визуализация"),
      value: items.length > exercises.length ? ready : empty,
      tone: items.length > exercises.length ? "done" : "",
    },
    {
      id: "exercise",
      name: t("Упражнение"),
      value: pending ? t("В ход") : started ? score(correct, total) : empty,
      tone: started ? (correct === total ? "done" : "partial") : "",
    },
  ] as const;
}
