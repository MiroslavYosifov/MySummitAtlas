import type { Topic } from "@/shared/labs/labTree";
import { type Card, type Graph, linked, replaceLinks } from "@/shared/workspace/catalog";
import { assignedLinks, keyFor, lessonLinkIds } from "@/shared/domain/lessons";
import type { Context } from "./context";
import { fileLinked } from "./folders";
import { t } from "../i18n";

type Records = Pick<Context, "courses" | "cards" | "labs" | "graph" | "projects">;
type Edge = Graph["pairs"][number];
const key = (edge: Edge) => [...edge].sort().join("/");

// Imported assignments belong to different records. Read them as edges without rewriting the originals.
function inherited({ courses, cards, labs }: Records): Edge[] {
  const owners = new Map(
    labs.activities.flatMap((c) =>
      c.topicId && labs.byTopic.has(c.topicId) ? [[c.id, c.topicId] as const] : [],
    ),
  );
  const refs = new Map<string, string[]>();
  for (const record of [...cards, ...labs.topics]) {
    if (record.lessonRef) {
      const list = refs.get(record.lessonRef) ?? [];
      list.push(record.id);
      refs.set(record.lessonRef, list);
    }
  }
  const exerciseLinks = cards.flatMap((c): Edge[] =>
    c.type === "exercise" && c.topicId && labs.byTopic.has(c.topicId) ? [[c.topicId, c.id]] : [],
  );
  return exerciseLinks.concat(
    courses.flatMap((c) =>
      c.lessons.flatMap((l) => {
        const id = keyFor(c, l);
        return lessonLinkIds(l, assignedLinks(l, refs.get(id) ?? [], owners)).map(
          (other): Edge => [id, other],
        );
      }),
    ),
  );
}
// Ignore deleted endpoints immediately. Prune their graph rows on the next link edit.
// A workspace snapshot can still restore the original assignments.
function present(ctx: Records) {
  const live = new Set(
    [...ctx.projects, ...ctx.cards, ...ctx.labs.topics, ...ctx.labs.labs, ...ctx.courses].map((x) => x.id),
  );
  for (const c of ctx.courses) for (const l of c.lessons) live.add(keyFor(c, l));
  for (const lab of ctx.labs.topics) live.add(lab.id.replace(/^topic-/, "read-"));
  return (pair: Edge) =>
    pair.every((id) => !/^(course|project|card|topic|read|lab)-/.test(id) || live.has(id));
}
export function effectiveGraph(ctx: Records): Graph {
  const graph = ctx.graph ?? { kind: "graph", id: "graph-links", pairs: [] };
  const seen = new Set(graph.detached?.map(key));
  const pairs = [...graph.pairs, ...inherited(ctx)].filter(present(ctx)).filter((pair) => {
    const id = key(pair);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  return { ...graph, pairs };
}
export function withLinks(ctx: Records, id: string, ids: string[]): Graph {
  const graph = ctx.graph;
  const legacy = new Set(linked({ ...graph, pairs: inherited(ctx) }, id));
  const next = replaceLinks(
    graph,
    id,
    ids.filter((x) => !legacy.has(x)),
  );
  // A single graph write also removes assignments stored on the opposite side.
  next.detached = [
    ...(graph.detached ?? []).filter((pair) => !pair.includes(id)),
    ...[...legacy].filter((other) => !ids.includes(other)).map((other): Edge => [id, other]),
  ];
  const keep = present(ctx);
  return { ...next, pairs: next.pairs.filter(keep), detached: next.detached.filter(keep) };
}
// Link a record that was just stored and is not part of the current context yet.
export function linkNew(ctx: Context, id: string, record: Card | Topic) {
  const next =
    record.kind === "card"
      ? { ...ctx, cards: [...ctx.cards, record] }
      : { ...ctx, labs: { ...ctx.labs, topics: [...ctx.labs.topics, record] } };
  const ids = [...new Set([...linked(effectiveGraph(ctx), id), record.id])];
  return ctx.api.store(withLinks(next, id, ids), t("Връзките са запазени"));
}
export async function saveLinks(ctx: Context, id: string, ids: string[]) {
  const before = new Set(linked(effectiveGraph(ctx), id));
  if (!(await ctx.api.store(withLinks(ctx, id, ids), t("Връзките са запазени")))) return false;
  await fileLinked(ctx, id, ids.filter((other) => !before.has(other)));
  return true;
}
