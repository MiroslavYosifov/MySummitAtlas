import { z } from "zod";
import { MAX_COVER, MAX_SOURCE, coverImage, size } from "@/shared/labs/types";

const name = z.string().trim().min(1).max(64);
export const cardKey = z.string().regex(/^[a-z][a-z0-9-]{0,80}$/);
export const canvasTarget = z.object({
  card: cardKey,
  canvas: z.string().uuid(),
  revision: z.number().int().nonnegative().max(2147483646),
});
/** Every change to a canvas that does not use AI. */
export const canvasAction = z.discriminatedUnion("op", [
  canvasTarget.extend({ op: z.literal("create"), title: name, example: z.boolean().optional() }).strict(),
  canvasTarget.extend({ op: z.literal("rename"), title: name }).strict(),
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
