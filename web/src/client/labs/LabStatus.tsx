import type { Context } from "../workspace/context";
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
