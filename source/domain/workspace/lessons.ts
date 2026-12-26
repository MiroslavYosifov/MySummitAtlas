import type { Course, Lesson } from "./model";

export const keyFor = (c: Course, l: Lesson) => c.id + ":" + l.id;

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
