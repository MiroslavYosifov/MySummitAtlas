import { z } from "zod";
import { app, validApp } from "./app";
import { board, type Board } from "./board";
import { card, validCard, type Card } from "./card";
import { category, folder, graph, type Category, type Folder, type Graph } from "./collections";
import { course, validCourse, type Course } from "./course";
import { lab, topic, type Lab, type Topic } from "./lab";
import { profile, type Preferences } from "./profile";
import { project, validProject, type Project } from "./project";
import type { AppLink } from "./app";

/** Every kind of record. Add new ones to the schema, to the type and, if fields depend on each other, to `validEntry`. */
export const entry = z.discriminatedUnion("kind", [
  profile,
  app,
  project,
  course,
  category,
  folder,
  graph,
  lab,
  topic,
  card,
  board,
]);
export type Entry = Preferences | AppLink | Project | Course | Category | Folder | Graph | Lab | Topic | Card | Board;

/** Rules that depend on more than one field. The key must match the ID and its kind. */
export function validEntry(key: string, e: Entry) {
  if (e.id !== key || (e.kind !== "profile" && !key.startsWith(e.kind + "-"))) return false;
  if (e.kind === "app") return validApp(e);
  if (e.kind === "card") return validCard(e);
  if (e.kind === "course") return validCourse(e);
  if (e.kind === "project") return validProject(e);
  return true;
}
