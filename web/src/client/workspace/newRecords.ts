import { type AppLink, type Course, idFor, type Project, type WorkTask } from "@/shared/workspace/model";

/** Empty records for the forms that add something. */
export const newTask = (project: string, fields: Partial<WorkTask> = {}): WorkTask => ({
  project,
  id: "",
  status: "To do",
  ...fields,
  title: "",
  summary: "",
  date: "",
  priority: "Medium",
});
export const newProject = (): Project => ({
  kind: "project",
  id: idFor("project"),
  name: "",
  details: "",
  url: "",
  tone: "violet",
  date: "",
  pin: true,
  archived: false,
  todos: [],
});
export const newApp = (): AppLink => ({
  kind: "app",
  id: idFor("app"),
  name: "",
  url: "",
  tone: "violet",
  icon: "globe",
  group: "Други",
  star: true,
});
export const newCourse = (): Course => ({
  kind: "course",
  id: idFor("course"),
  name: "",
  details: "",
  url: "",
  tone: "violet",
  symbol: "book",
  pin: false,
  lessons: [],
});
