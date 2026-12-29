import { z } from "zod";
import { normalizeLink, tones } from "../workspace/model";

/** Fields shared by several kinds of records. */
export const key = z.string().regex(/^[a-z][a-z0-9-]{0,80}$/);
export const name = z.string().trim().min(1).max(120);
export const tone = z.enum(tones);
export const date = z.union([z.literal(""), z.string().date()]);
export const details = z.string().max(8000);
export const url = z
  .string()
  .max(2500)
  .refine((v) => normalizeLink(v) === v);
export const recordTime = z.number().int().positive().max(8640000000000000);
export const lessonRef = z
  .string()
  .regex(/^[a-z0-9-]+:[a-z0-9-]+$/)
  .max(170);
/** A course, or a lesson in it. */
export const studyRef = z
  .string()
  .regex(/^course-[a-z0-9-]+(:[a-z0-9-]+)?$/)
  .max(170);
export const tags = z.array(z.string().max(40)).max(16);
export const ref = z.string().regex(/^[a-z][a-z0-9:-]{0,179}$/);
export const refs = z
  .array(ref)
  .max(2500)
  .refine((a) => a.length === new Set(a).size);
export const steps = z
  .array(
    z.object({
      id: key,
      name: z.string().trim().min(1).max(250),
      done: z.boolean(),
    }),
  )
  .max(200)
  .refine((a) => new Set(a.map((x) => x.id)).size === a.length);

/** Dates that only the server sets. They are never accepted from a request. */
export type Stored<T> = T & { updatedAt?: number };

export const unique = (values: (string | number)[]) => new Set(values).size === values.length;
