import { z } from "zod";
import {
  bookCovers, difficulties, exerciseModes, kinds, parent, questionLimit, questionTextLimit, questionTextSize,
  questionTypes, repeats, resourceKinds, reviewStates, statuses,
} from "../workspace/catalog";
import { date, key, lessonRef, name, recordTime, steps, tags, tone, url, type Stored } from "./fields";
import { folderId } from "./collections";
import { topicId } from "./lab";

export const questionOptions = z.object({
  format: z.enum(questionTypes).optional(),
  options: z.array(z.string().max(500)).max(12).optional(),
  hint: z.string().max(2000).optional(),
  explanation: z.string().max(2000).optional(),
  tolerance: z.number().nonnegative().finite().optional(),
  unit: z.string().max(50).optional(),
});
const oneOf = <K extends string>(options: Record<K, string>) => z.enum(Object.keys(options) as [K, ...K[]]);
export const question = questionOptions.extend({
  question: z
    .string()
    .max(32000)
    .refine((v) => !!v.trim()),
  answer: z.string().max(32000),
});
export const card = z.object({
  /** Book: the page reached so far. */
  page: z.number().int().nonnegative().max(100000).optional(),
  resourceKind: oneOf(resourceKinds).optional(),
  review: oneOf(reviewStates).optional(),
  difficulty: oneOf(difficulties).optional(),
  repeat: oneOf(repeats).optional(),
  firstQuestion: questionOptions.optional(),
  exerciseMode: z.enum(exerciseModes).optional(),
  shuffle: z.boolean().optional(),
  results: z.array(z.enum(["correct","wrong","answered"]).nullable()).max(questionLimit).optional(),
  projectId: key.regex(/^project-[a-z0-9][a-z0-9-]*$/).optional(),
  topicId: topicId.optional(),
  moreQuestions: z
    .array(question)
    .max(questionLimit - 1)
    .optional(),
  kind: z.literal("card"),
  cover: z.enum(bookCovers).optional(),
  createdAt: recordTime.optional(),
  tags: tags.optional(),
  /** Only records in the knowledge base are kept in folders. */
  folder: folderId.optional(),
  lessonRef: lessonRef.optional(),
  requires: key.optional(),
  id: key,
  name,
  tone,
  group: z.union([key, z.literal("")]),
  type: z.enum(kinds),
  date,
  url,
  details: z.string().max(32000),
  extra: z.string().max(32000),
  steps,
  pin: z.boolean(),
  status: z.number().int().nonnegative(),
});

export type QuestionOptions = z.infer<typeof questionOptions>;
export type Question = z.infer<typeof question>;
export type Card = Stored<z.infer<typeof card>>;

/** Fields that only some types of cards may have. */
export function validCard(e: Card) {
  const space = parent(e.type);
  const exercise = e.type === "exercise";
  return (
    (exercise || !(e.firstQuestion || e.exerciseMode || e.shuffle !== undefined || e.results)) &&
    (!e.results || e.results.length === 1 + (e.moreQuestions?.length ?? 0)) &&
    (!e.moreQuestions ||
      (exercise &&
        (!e.moreQuestions.length || !!e.details.trim()) &&
        questionTextSize(e.moreQuestions) <= questionTextLimit)) &&
    (!e.topicId || exercise || space === "labs") &&
    (!e.folder || space === "knowledge") &&
    (!e.projectId || space === "engineering") &&
    e.status < (statuses[e.type]?.length ?? 1)
  );
}
