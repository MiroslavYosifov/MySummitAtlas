import type { LessonTree } from "@/shared/workspace/lessonTree";
import type { Course, Lesson } from "@/shared/workspace/model";
import { type Card, type Graph, linked } from "@/shared/workspace/catalog";

export const keyFor = (c: Course, l: Lesson) => c.id + ":" + l.id;

export function studyPath(courseId: string, lessonId: string, noteId?: string) {
  return noteId ? `${courseId}~${lessonId}~${noteId}` : `${courseId}~${lessonId}`;
}

export function studyLocation(courses: Course[], cards: Card[], detail: string, graph?:Graph) {
  const [courseId, lessonId, noteId] = detail.split("~");
  const course = courses.find((item) => item.id === courseId);
  if (!course) return;
  const selectedLesson = course.lessons.find((item) => item.id === lessonId);
  const lesson = selectedLesson ?? course.lessons[0];
  const note = cards.find((item) => item.id === noteId && (item.type === "note" || item.type === "exercise"));
  const linkedNote = selectedLesson && note && (graph ? linked(graph,keyFor(course,selectedLesson)) : lessonLinkIds(
    selectedLesson,
    note.lessonRef === keyFor(course, selectedLesson) ? [note.id] : [],
  )).includes(note.id) ? note : undefined;
  return { course, lesson, note: linkedNote };
}

export type StudyLocation = NonNullable<ReturnType<typeof studyLocation>>;

export function record(l: Lesson, result: string, success?: boolean) {
  const time = Date.now(),
    level = success === false ? 0 : Math.min((l.level || 0) + 1, 6);
  const next = time + [1, 1, 3, 7, 14, 30, 60][level] * 86400000;
  return {
    ...l,
    ...(success === undefined ? {} : { next, level }),
    history: [{ time, result }, ...(l.history || [])].slice(0, 25),
  };
}

// Only inherited assignments collapse to the lab. Manually picked activities remain direct.
export function assignedLinks(lesson: Lesson, ids: string[], owners: ReadonlyMap<string, string>) {
  return [...new Set(ids.flatMap(id => {
    const owner = owners.get(id);
    if (!owner) return [id];
    // Keep dismissed legacy IDs in the automatic set so later saves retain their exclusion.
    return [lesson.hiddenLinks?.includes(id) ? id : owner];
  }))];
}

export function lessonLinkIds(l: Lesson, automatic: string[]) {
  return [...new Set([...(l.links || []), ...automatic.filter((id) => !l.hiddenLinks?.includes(id))])];
}

export function updateLessonLinks(l: Lesson, selected: string[], automatic: string[]) {
  return {
    ...l,
    links: [...new Set(selected.filter((id) => !automatic.includes(id)))],
    hiddenLinks: [...new Set(automatic.filter((id) => !selected.includes(id)))],
  };
}

// Subtopics are opened from the resource list. Continue past the current branch.
export function topicNeighbors(tree: LessonTree, lesson: Lesson) {
  const index = tree.ordered.findIndex(item => item.id === lesson.id);
  const depth = tree.depth.get(lesson.id) ?? 0;
  return {
    previous: tree.ordered[index - 1],
    next: tree.ordered.slice(index + 1).find(item => (tree.depth.get(item.id) ?? 0) <= depth),
  };
}
