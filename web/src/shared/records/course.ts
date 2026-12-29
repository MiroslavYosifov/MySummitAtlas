import { z } from "zod";
import { levels } from "../plan/model";
import { lessonTree } from "../workspace/lessonTree";
import { symbols } from "../workspace/model";
import { details, key, name, recordTime, tone, unique, url, type Stored } from "./fields";

export const lesson = z.object({
  id: key,
  parentId: key.optional(),
  name: z.string().trim().min(1).max(250),
  done: z.boolean(),
  description: details.optional(),
  priority: z.enum(levels).optional(),
  links: z.array(key).max(250).optional(),
  hiddenLinks: z.array(key).max(250).optional(),
  module: z.string().max(60).optional(),
  prereq: key.optional(),
  progress: z.array(z.boolean()).length(3).optional(),
  question: z.string().max(350).optional(),
  answer: z.string().max(700).optional(),
  next: z.number().int().nonnegative().max(8640000000000000).optional(),
  level: z.number().int().min(0).max(6).optional(),
  history: z
    .array(
      z.object({
        time: z.number().int().nonnegative().max(8640000000000000),
        result: z.string().max(140),
      }),
    )
    .max(25)
    .optional(),
});
export type Lesson = z.infer<typeof lesson>;

export const course = z.object({
  kind: z.literal("course"),
  createdAt: recordTime.optional(),
  group: key.optional(),
  id: key,
  name,
  url,
  tone,
  pin: z.boolean(),
  details,
  symbol: z.enum(symbols),
  lessons: z
    .array(lesson)
    .max(500)
    .transform((items, ctx) => {
      const tree = lessonTree(items);
      if (!tree.valid) {
        ctx.addIssue({ code: "custom", message: "Invalid topic hierarchy" });
        return z.NEVER;
      }
      return tree.ordered;
    }),
});
export type Course = Stored<z.infer<typeof course>>;

export const validCourse = (e: Course) => unique(e.lessons.map((x) => x.id));
