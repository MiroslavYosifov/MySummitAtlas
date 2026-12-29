import { z } from "zod";
import { levels, stages } from "../plan/model";
import { date, details, key, lessonRef, name, recordTime, tone, unique, url, type Stored } from "./fields";
import { depends, linkedPlanning, planning, repeat, task } from "./plan";

const optional = task
  .pick({ milestone: true, decision: true, notes: true, cover: true, steps: true, area: true })
  .partial();
export const todo = optional.extend({
  id: key,
  title: task.shape.title,
  summary: task.shape.summary,
  date,
  priority: z.enum(levels),
  status: z.enum(stages),
  lessonRef: lessonRef.optional(),
  repeat: repeat.optional(),
  depends: depends.optional(),
});
export const project = z.object({
  planning: planning.optional(),
  kind: z.literal("project"),
  createdAt: recordTime.optional(),
  requires: key.optional(),
  group: key.optional(),
  id: key,
  name,
  url,
  date,
  tone,
  pin: z.boolean(),
  details,
  archived: z.boolean(),
  todos: z.array(todo).max(1500),
});

export type Todo = z.infer<typeof todo>;
export type Project = Stored<z.infer<typeof project>>;

export function validProject({ todos, planning }: Project) {
  const milestones = planning?.milestones ?? [];
  const decisions = planning?.decisions ?? [];
  return (
    unique(todos.map((x) => x.id)) &&
    unique(milestones.map((x) => x.id)) &&
    unique(decisions.map((x) => x.id)) &&
    (!planning ||
      (milestones.every((x) => x.id < planning.nextMilestone) &&
        decisions.every((x) => x.id < planning.nextDecision))) &&
    linkedPlanning(todos, { milestones, decisions })
  );
}
