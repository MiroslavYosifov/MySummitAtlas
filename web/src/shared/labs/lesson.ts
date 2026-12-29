import type { LessonAction } from "../contracts/labs";
import type { Question } from "../workspace/catalog";
export const lessonTasks = ["simplify", "example", "diagram", "quiz"] as const;
export type BlockTask = (typeof lessonTasks)[number];
export type LessonInput = LessonAction["input"];
export type LessonResult = { questions: Question[] } | { markdown: string };
export const batchLimit = 10;
