import type { Question, QuestionType } from "../workspace/catalog";
export const lessonTasks = ["simplify", "example", "diagram", "quiz"] as const;
export type BlockTask = (typeof lessonTasks)[number];
export type LessonInput = { source: string } & (
  | {
      task: "questions";
      formats: QuestionType[];
      focus: string;
      goal: "recall" | "mixed" | "apply";
      avoid?: string;
    }
  | { task: "page"; sections: string[]; shape: string; include: string[]; length: string }
  | { task: "revise"; request: string }
  | { task: BlockTask }
);
export type LessonResult = { questions: Question[] } | { markdown: string };
export const batchLimit = 10;
