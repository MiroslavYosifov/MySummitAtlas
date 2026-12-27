import { areas, covers, levels, states, stages } from "@/shared/plan/model";
import { z } from "zod";
const id = z.number().int().positive();
const title = z.string().trim().min(1).max(160);
const summary = z.string().max(1200);
const notes = z.string().max(16000);
const date = z.union([z.literal(""), z.string().date()]);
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
export const schema = z.object({
  revision: z.number().int().nonnegative(),
  plan: z.object({
    createdAt: z.number().int().positive().max(8640000000000000).optional(),
    name: title,
    summary,
    lab,
    nextTask: id,
    nextDecision: id,
    nextMilestone: id,
    tasks: z
      .array(
        z.object({
          id,
          title,
          lessonRef: z
            .string()
            .regex(/^[a-z0-9-]+:[a-z0-9-]+$/)
            .max(170)
            .optional(),
          repeat: z.enum(["daily", "weekly", "monthly"]).optional(),
          depends: z
            .string()
            .regex(/^[a-z0-9-]{1,81}$/)
            .optional(),
          summary,
          notes,
          date,
          area: z.enum(areas),
          status: z.enum(stages),
          priority: z.enum(levels),
          milestone: z.number().int().nonnegative(),
          decision: z.number().int().nonnegative(),
          cover: z.enum(covers),
          steps: z.array(z.object({ text: z.string().min(1).max(500), done: z.boolean() })).max(150),
        }),
      )
      .max(2500),
    milestones: z.array(z.object({ id, title, summary, date })).max(250),
    decisions: z
      .array(z.object({ id, title, summary, state: z.enum(states), rationale: notes }))
      .max(500),
  }),
});
