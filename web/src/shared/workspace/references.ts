import type { Plan } from "../plan/model";
import { buildLabs, looseLab, looseTopic } from "../labs/labTree";
import { simID, simProject, type Entry, type Workspace } from "./model";
import { taskId } from "./catalog";

// Keys are scoped to one workspace. Include addressable children, not just database rows.
export function linkIndex(items: Entry[], plan?: Plan) {
  const targets = new Set<string>();
  const lessons = new Set<string>();
  const projects = new Set<string>();
  const cards = new Set<string>();
  const labs = buildLabs(
    items,
    items.filter((e) => e.kind === "card"),
  );
  const records = plan ? [...items, simProject({ plan, revision: 1 }, false)] : items;
  for (const e of records) {
    if (e.kind === "profile" || e.kind === "graph") continue;
    targets.add(e.id);
    if (e.kind === "card") cards.add(e.id);
    if (e.kind === "course")
      for (const lesson of e.lessons) {
        const key = e.id + ":" + lesson.id;
        lessons.add(key);
        targets.add(key);
      }
    if (e.kind === "project") {
      projects.add(e.id);
      for (const task of e.todos) targets.add(taskId({ project: e.id, id: task.id }));
      for (const d of e.planning?.decisions ?? [])
        targets.add("decision:" + (e.id === simID ? "" : e.id + ":") + d.id);
    }
  }
  for (const topic of labs.topics) {
    targets.add(topic.id);
    targets.add(topic.id.replace(/^topic-/, "read-"));
  }
  return { targets, lessons, projects, cards, labs };
}
type Index = ReturnType<typeof linkIndex>;

// The same rules reject invalid new references and omit dangling old ones from the live view.
// No database rows are rewritten during reads.
export function checkReferences(items: Entry[], plan?: Plan, index?: Index) {
  let invalid = false;
  const missing = new Set<string>();
  function keep(id: string, ok: boolean) {
    if (!ok) {
      invalid = true;
      missing.add(id);
    }
    return ok;
  }
  const target = (id: string) => keep(id, !!index?.targets.has(id));
  function lesson<T extends { lessonRef?: string }>(item: T) {
    return !item.lessonRef || keep(item.lessonRef, !!index?.lessons.has(item.lessonRef))
      ? item
      : { ...item, lessonRef: undefined };
  }
  const clean = items.map((e): Entry => {
    switch (e.kind) {
      case "graph": {
        // Visit both endpoints even when collecting unresolved keys before a database lookup.
        const pair = ([a, b]: [string, string]) => {
          const left = target(a),
            right = target(b);
          return left && right;
        };
        return { ...e, pairs: e.pairs.filter(pair), detached: e.detached?.filter(pair) };
      }
      case "card": {
        const c = lesson(e);
        const topicId =
          !c.topicId || c.topicId === looseTopic || keep(c.topicId, !!index?.labs.byTopic.has(c.topicId))
            ? c.topicId
            : undefined;
        const projectId =
          !c.projectId || keep(c.projectId, !!index?.projects.has(c.projectId)) ? c.projectId : undefined;
        const requires =
          !c.requires || keep(c.requires, !!index?.cards.has(c.requires)) ? c.requires : undefined;
        const folder = !c.folder || target(c.folder) ? c.folder : undefined;
        return topicId === c.topicId && projectId === c.projectId && requires === c.requires && folder === c.folder
          ? c
          : { ...c, topicId, projectId, requires, folder };
      }
      case "topic": {
        const t = lesson(e);
        return t.labId === looseLab || keep(t.labId, !!index?.labs.byLab.has(t.labId))
          ? t
          : { ...t, labId: looseLab };
      }
      case "course":
        return {
          ...e,
          lessons: e.lessons.map((l) =>
            l.links || l.hiddenLinks
              ? { ...l, links: l.links?.filter(target), hiddenLinks: l.hiddenLinks?.filter(target) }
              : l,
          ),
        };
      case "project":
        return {
          ...e,
          requires:
            !e.requires || keep(e.requires, !!index?.projects.has(e.requires)) ? e.requires : undefined,
          todos: e.todos.map(lesson),
        };
      case "profile":
        return { ...e, focus: e.focus?.filter(target) };
      case "board":
        return {
          ...e,
          widgets: e.widgets.map((w) => ({
            ...w,
            ids: w.ids.filter(target),
            source: !w.source || target(w.source) ? w.source : "",
          })),
        };
      default:
        return e;
    }
  });
  const cleanPlan = plan && { ...plan, tasks: plan.tasks.map(lesson) };
  return { invalid, missing, items: invalid ? clean : items, plan: invalid ? cleanPlan : plan };
}

export function cleanWorkspace(data: Workspace): Workspace {
  const { library, snapshot } = data;
  const plan = snapshot.revision ? snapshot.plan : undefined;
  const result = checkReferences(library.items, plan, linkIndex(library.items, plan));
  if (!result.invalid) return data;
  return {
    ...data,
    library: { ...library, items: result.items },
    snapshot: result.plan ? { ...snapshot, plan: result.plan } : snapshot,
  };
}
