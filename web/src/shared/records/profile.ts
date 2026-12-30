import { z } from "zod";
import { languages } from "../languages";
import { homeBlocks, librarySizes, normalizeHomeBlocks } from "../workspace/model";
import { key, ref, refs, tone } from "./fields";

export const profile = z.object({
  kind: z.literal("profile"),
  id: z.literal("profile"),
  homeLayout: z.array(z.union([z.enum(homeBlocks), z.literal("saved"), z.literal("recent"), z.literal("progress")])).max(homeBlocks.length + 3)
    .refine(a => new Set(a).size === a.length).transform(normalizeHomeBlocks).optional(),
  focus: z.array(ref).max(3).refine(a => new Set(a).size === a.length).optional(),
  projectTabs: z.record(key, z.object({ decisions:z.boolean(), documentation:z.boolean() })).optional(),
  name: z.string().trim().max(40),
  simPin: z.boolean(),
  external: z.boolean(),
  theme: z.enum(["light", "dark", "auto"]).optional(),
  language: z.enum(languages).optional(),
  compact: z.boolean().optional(),
  quickNote: z.boolean().optional(),
  hideHero: z.boolean().optional(),
  hideLabs: z.boolean().optional(),
  librarySize: z.enum(librarySizes).optional(),
  accent: tone.optional(),
  /** The guided tour: where the person is and which records belong to it. */
  tutorial: z.object({
    id: key,
    version: z.number().int().positive(),
    // "new" is in accounts from the time when the mission opened by itself.
    status: z.enum(["new", "active", "paused", "done", "skipped"]),
    step: key.optional(),
    /** Its records have IDs that end with the session. Without one there is nothing left to remove. */
    session: z.string().uuid().optional(),
  }).optional(),
  start: z.union([key, z.literal("")]).optional(),
  order: z
    .object({
      apps: refs,
      pins: refs,
      courses: refs,
      spaces: refs,
      cards: refs,
      boards: refs,
      categories: refs,
      projects: refs,
    })
    .partial()
    .optional(),
});

export type Preferences = z.infer<typeof profile>;
