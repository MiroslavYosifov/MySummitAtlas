import type { Todo } from "./workspace/model";
import type { Milestone } from "./plan/model";

export type PublicTask = Pick<Todo, "title" | "summary" | "status" | "priority" | "date" | "steps">;
export type PublicSimulation = {
  name: string;
  details: string;
  canvases: { title: string; source: string }[];
};
type Header = { name: string; details: string };
export type SharedItem = Header &
  (
    | { kind: "project"; date: string; tasks: PublicTask[]; milestones: Milestone[] }
    | { kind: "lab"; simulations: PublicSimulation[] }
  );
export const shareRoute = "/share#";
