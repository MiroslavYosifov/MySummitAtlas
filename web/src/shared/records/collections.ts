import { z } from "zod";
import { key, name, ref, tone } from "./fields";

export const category = z.object({
  parent: key.optional(),
  kind: z.literal("category"),
  id: key,
  name: name.max(48),
  tone,
});
export const graph = z.object({
  kind: z.literal("graph"),
  id: z.literal("graph-links"),
  detached: z.array(z.tuple([ref, ref])).max(5000).optional(),
  pairs: z
    .array(z.tuple([ref, ref]))
    .max(5000)
    .refine(
      (a) =>
        a.every(([x, y]) => x !== y) &&
        new Set(a.map((p) => [...p].sort().join("/"))).size === a.length,
    ),
});

export type Category = z.infer<typeof category>;
export type Graph = z.infer<typeof graph>;
