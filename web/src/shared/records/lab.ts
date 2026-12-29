import { z } from "zod";
import { key, lessonRef, name, studyRef, tags } from "./fields";

const labId = key.regex(/^lab-[a-z0-9][a-z0-9-]*$/);
export const topicId = key.regex(/^topic-[a-z0-9][a-z0-9-]*$/);
const baseNode = {
  name,
  details: z.string().max(800),
  created: z.number().int().safe().nonnegative(),
};
export const lab = z.object({
  ...baseNode,
  kind: z.literal("lab"),
  id: labId,
  /** The course or lesson this folder was made for. */
  ref: studyRef.optional(),
});
export const topic = z.object({
  ...baseNode,
  kind: z.literal("topic"),
  pin: z.boolean().optional(),
  theory: z.string().max(32000).optional(),
  id: topicId,
  labId,
  lessonRef: lessonRef.optional(),
  tags: tags.optional(),
});

export type Lab = z.infer<typeof lab>;
export type Topic = z.infer<typeof topic>;
