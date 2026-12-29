import { z } from "zod";
import { widgetTypes } from "../workspace/catalog";
import { date, details, key, name, refs, steps, tone } from "./fields";

export const widget = z.object({
  id: key,
  name,
  tone,
  wide: z.boolean(),
  height: z.number().int().min(120).max(900).optional(),
  type: z.enum(widgetTypes),
  source: z.string().max(90),
  filter: z.string().max(40),
  details,
  ids: refs,
  steps,
  date,
  value: z.number().int().min(0).max(10000000),
  target: z.number().int().min(1).max(10000000),
});
export const board = z.object({
  kind: z.literal("board"),
  id: key,
  name,
  tone,
  pin: z.boolean(),
  widgets: z
    .array(widget)
    .max(60)
    .refine((a) => new Set(a.map((w) => w.id)).size === a.length),
});

export type Widget = z.infer<typeof widget>;
export type Board = z.infer<typeof board>;
