import type { Card } from "./workspace/catalog";
import type { Todo } from "./workspace/model";
import type { Milestone } from "./plan/model";

export type PublicTask = Pick<Todo, "title" | "summary" | "status" | "priority" | "date" | "steps">;
export type PublicExercise = Pick<
  Card,
  "name" | "details" | "extra" | "firstQuestion" | "moreQuestions" | "exerciseMode" | "shuffle"
>;
export type PublicSimulation = {
  name: string;
  details: string;
  canvases: { title: string; source: string }[];
};
type Header = { name: string; details: string };
export type SharedItem = Header &
  (
    | { kind: "project"; date: string; tasks: PublicTask[]; milestones: Milestone[] }
    | { kind: "lab"; theory: string; simulations: PublicSimulation[]; exercises: PublicExercise[] }
  );
export const shareRoute = "/share#";
