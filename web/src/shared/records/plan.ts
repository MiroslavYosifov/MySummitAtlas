import { z } from "zod";
import { areas, covers, levels, states, stages } from "../plan/model";
import { date, lessonRef, recordTime } from "./fields";

const id = z.number().int().positive();
const title = z.string().trim().min(1).max(160);
const summary = z.string().max(1200);
const notes = z.string().max(16000);
const lab = z.object({
  entities: id.max(1000000),
  hz: id.max(240),
  bits: z.union([z.literal(8), z.literal(12), z.literal(16), z.literal(24), z.literal(32)]),
  minutes: id.max(1440),
  interval: id.max(300),
  extra: z.number().int().min(0).max(4096),
  events: z.number().int().min(0).max(100000),
  bytes: id.max(100000),
  bitrate: z.number().min(0).max(100),
});

export const repeat = z.enum(["daily", "weekly", "monthly"]);
export const depends = z.string().regex(/^[a-z0-9-]{1,81}$/);
export const step = z.object({ text: z.string().min(1).max(500), done: z.boolean() });
export const task = z.object({
  id,
  title,
  lessonRef: lessonRef.optional(),
  repeat: repeat.optional(),
  depends: depends.optional(),
  summary,
  notes,
  date,
  area: z.enum(areas),
  status: z.enum(stages),
  priority: z.enum(levels),
  milestone: z.number().int().nonnegative(),
  decision: z.number().int().nonnegative(),
  cover: z.enum(covers),
  steps: z.array(step).max(150),
});
export const milestone = z.object({ id, title, summary, date });
export const decision = z.object({ id, title, summary, state: z.enum(states), rationale: notes });
/** Milestones and decisions of a project. */
export const planning = z.object({
  milestones: z.array(milestone).max(250),
  decisions: z.array(decision).max(500),
  nextMilestone: id,
  nextDecision: id,
});
/** The built-in Simulation Editor project. */
export const plan = planning.extend({
  createdAt: recordTime.optional(),
  name: title,
  summary,
  lab,
  nextTask: id,
  tasks: z.array(task).max(2500),
});

export type Lab = z.infer<typeof lab>;
export type Step = z.infer<typeof step>;
export type Task = z.infer<typeof task>;
export type Milestone = z.infer<typeof milestone>;
export type Decision = z.infer<typeof decision>;
export type Planning = z.infer<typeof planning>;
export type Plan = z.infer<typeof plan> & { updatedAt?: number };

/** Every task must point to a milestone and a decision from the same plan. */
export function linkedPlanning(
  tasks: { milestone?: number; decision?: number }[],
  { milestones, decisions }: Pick<Planning, "milestones" | "decisions">,
) {
  const m = new Set(milestones.map((x) => x.id));
  const d = new Set(decisions.map((x) => x.id));
  return tasks.every((t) => (!t.milestone || m.has(t.milestone)) && (!t.decision || d.has(t.decision)));
}
