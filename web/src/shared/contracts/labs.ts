import { z } from "zod";
import { batchLimit, lessonTasks } from "../labs/lesson";
import { efforts, models, type Model } from "../labs/models";
import {
  MAX_COVER, MAX_PROMPT, MAX_SOURCE, coverImage, size, type Access, type ModelCheck, type Usage,
} from "../labs/types";
import { languages } from "../languages";
import { questionTypes } from "../workspace/catalog";

const title = z.string().trim().min(1).max(64);
export const cardKey = z.string().regex(/^[a-z][a-z0-9-]{0,80}$/);
export const canvasTarget = z.object({
  card: cardKey,
  canvas: z.string().uuid(),
  revision: z.number().int().nonnegative().max(2147483646),
});
/** POST /api/labs. Every change to a canvas that does not use AI. */
export const canvasAction = z.discriminatedUnion("op", [
  canvasTarget.extend({ op: z.literal("create"), title, example: z.boolean().optional() }).strict(),
  canvasTarget.extend({ op: z.literal("rename"), title }).strict(),
  canvasTarget.extend({ op: z.literal("remove") }).strict(),
  canvasTarget
    .extend({
      op: z.literal("save"),
      source: z
        .string()
        .min(1)
        .max(MAX_SOURCE)
        .refine((s) => !!s.trim() && size(s) <= MAX_SOURCE),
    })
    .strict(),
  canvasTarget.extend({ op: z.literal("restore"), n: z.number().int().positive().safe() }).strict(),
  canvasTarget.extend({ op: z.literal("selectVersion"), n: z.number().int().positive().safe() }).strict(),
  canvasTarget.extend({ op: z.literal("deleteVersion"), n: z.number().int().positive().safe() }).strict(),
  canvasTarget
    .extend({
      op: z.literal("cover"),
      image: z.string().max(MAX_COVER).regex(coverImage),
      auto: z.boolean().optional(),
    })
    .strict(),
]);
export type CanvasAction = z.infer<typeof canvasAction>;

/** Ask about a canvas or change it. */
export const chatAction = canvasTarget
  .extend({
    op: z.literal("send"),
    model: z.enum(models).optional(),
    effort: z.enum(efforts).optional(),
    stream: z.boolean().optional(),
    patch: z.boolean().optional(),
    selection: z.string().min(1).max(MAX_SOURCE).optional(),
    attachment: z.string().max(16000).optional(),
    image: z
      .string()
      .max(850000)
      .regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/)
      .optional(),
    prompt: z.string().trim().min(1).max(MAX_PROMPT),
    mode: z.enum(["ask", "edit"]),
    request: z.string().uuid(),
  })
  .strict();
export type ChatAction = z.infer<typeof chatAction>;

const short = z.string().trim().min(1).max(200);
const lessonSource = { source: z.string().trim().min(1).max(32000) };
/** Draft or edit learning materials. */
export const lessonAction = z
  .object({
    op: z.literal("lesson"),
    request: z.string().uuid(),
    language: z.enum(languages),
    input: z.discriminatedUnion("task", [
      z
        .object({
          ...lessonSource,
          task: z.literal("questions"),
          formats: z.array(z.enum(questionTypes)).min(1).max(batchLimit),
          focus: z.string().max(400),
          goal: z.enum(["recall", "mixed", "apply"]),
          avoid: z.string().max(1500).optional(),
        })
        .strict(),
      z
        .object({
          ...lessonSource,
          task: z.literal("page"),
          sections: z.array(short).min(1).max(20),
          shape: short,
          include: z.array(short).max(4),
          length: short,
        })
        .strict(),
      z.object({ ...lessonSource, task: z.literal("revise"), request: z.string().trim().min(1).max(500) }).strict(),
      z.object({ ...lessonSource, task: z.enum(lessonTasks) }).strict(),
    ]),
  })
  .strict();
export type LessonAction = z.infer<typeof lessonAction>;

/** Ask about a published item. */
export const sharedAction = z
  .object({
    op: z.literal("shared"),
    request: z.string().uuid(),
    token: z.string().uuid(),
    mode: z.enum(["ask", "edit"]),
    prompt: z.string().trim().min(1).max(MAX_PROMPT),
    language: z.enum(languages),
    canvas: z
      .object({ simulation: z.number().int().nonnegative(), index: z.number().int().nonnegative() })
      .strict()
      .optional(),
    draft: z
      .string()
      .max(MAX_SOURCE)
      .refine((v) => size(v) <= MAX_SOURCE)
      .optional(),
  })
  .strict();
export type SharedAction = z.infer<typeof sharedAction>;

/** Test the connection to a model without using it. */
export const modelCheck = z.object({ op: z.literal("check"), model: z.enum(models).optional() }).strict();
export type CheckResponse = { status: ModelCheck };

/** GET /api/labs?lesson=access. Canvas requests answer with a LabState instead. */
export type AccessResponse = { access: Access; model: Model; usage: Usage | null };
/** The answer to a SharedAction. */
export type SharedResponse = { reply: string; source?: string; usage: Usage };
