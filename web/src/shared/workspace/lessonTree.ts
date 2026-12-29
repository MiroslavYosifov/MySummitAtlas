import { totals, type Lesson } from "./model";

// Keep lesson IDs and links stable when a branch changes depth.
export function lessonTree(lessons: Lesson[]) {
  const children = new Map<string, Lesson[]>();
  const byId = new Map(lessons.map((item) => [item.id, item]));
  const roots: Lesson[] = [];
  for (const item of lessons) {
    if (!item.parentId) roots.push(item);
    else {
      const group = children.get(item.parentId) ?? [];
      group.push(item);
      children.set(item.parentId, group);
    }
  }

  const ordered: Lesson[] = [];
  const depth = new Map<string, number>();
  const stack = roots.slice().reverse();
  while (stack.length) {
    const item = stack.pop()!;
    if (depth.has(item.id)) continue;
    depth.set(item.id, item.parentId ? depth.get(item.parentId)! + 1 : 0);
    ordered.push(item);
    const group = children.get(item.id);
    if (group) stack.push(...group.slice().reverse());
  }

  // Every valid topic is reachable from exactly one root.
  const valid = ordered.length === lessons.length;
  const leaves = ordered.filter((item) => !children.has(item.id));
  // Only main topics count, so adding a subtopic never lowers the progress.
  const stats = totals(roots);
  if (stats.done < stats.total) stats.percent = Math.min(99, stats.percent);
  const counted = new Set<string>();
  const waiting: Lesson[] = [];
  for (const item of ordered) {
    // Subtopics of a finished main topic are optional.
    if (item.parentId ? counted.has(item.parentId) : item.done) counted.add(item.id);
    else if (!item.done) waiting.push(item);
  }
  /** The topic to continue with. It is missing when the path is finished. */
  const next = waiting.find((item) => !children.has(item.id)) ?? waiting[0];
  function ancestors(item: Lesson) {
    const path: Lesson[] = [];
    let parent = item.parentId && byId.get(item.parentId);
    while (parent && path.length < lessons.length) {
      path.push(parent);
      parent = parent.parentId && byId.get(parent.parentId);
    }
    return path.reverse();
  }
  function branches(id: string) {
    return (children.get(id) ?? []).map((item) => byId.get(item.id)!);
  }
  return { valid, ordered, depth, ancestors, branches, leaves, stats, next };
}

export type LessonTree = ReturnType<typeof lessonTree>;

export function toggleLesson(items: Lesson[], id: string) {
  return lessonTree(
    items.map((item) => {
      if (item.id !== id) return item;
      const done = !item.done;
      return { ...item, done, progress: [done, done, done] };
    }),
  ).ordered;
}

// Removing a heading keeps its descendants and their links in the path.
export function removeLesson(items: Lesson[], removed: Lesson) {
  return lessonTree(
    items
      .filter((item) => item.id !== removed.id)
      .map((item) => (item.parentId === removed.id ? { ...item, parentId: removed.parentId } : item)),
  ).ordered;
}
