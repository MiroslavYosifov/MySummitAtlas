import { z } from "zod";
import type { SharedItem } from "@/shared/sharing";
import { MAX_PROMPT, MAX_SOURCE, size, type History } from "@/shared/labs/types";
import { languages } from "@/shared/languages";
import { makePayload } from "../labs/ai";

export const sharedAction = z
  .object({
    op: z.literal("shared"),
    request: z.string().uuid(),
    token: z.string().uuid(),
    mode: z.enum(["ask", "edit"]),
    prompt: z.string().trim().min(1).max(MAX_PROMPT),
    language: z.enum(languages),
    canvas: z
      .object({ simulation: z.number().int().nonnegative(), index: z.number().int().nonnegative() })
      .strict()
      .optional(),
    draft: z
      .string()
      .max(MAX_SOURCE)
      .refine((v) => size(v) <= MAX_SOURCE)
      .optional(),
  })
  .strict();

export function sharedPayload(item: SharedItem, action: z.infer<typeof sharedAction>) {
  const selection = action.canvas;
  const simulation = item.kind === "lab" && selection ? item.simulations[selection.simulation] : null;
  const canvas = simulation && selection ? simulation.canvases[selection.index] : null;
  if (selection && !canvas) return null;
  const source = action.draft ?? canvas?.source ?? (item.kind === "lab" ? item.theory : item.details);
  const history: History = { turns: [], versions: [] };
  if (source) history.versions.push({ n: 1, label: "Copy", source, time: 0 });
  const prompt = action.prompt;
  const extra = canvas
    ? undefined
    : {
        language: action.language,
        field: item.kind === "lab" ? "lab theory" : "project description",
        context:
          item.kind === "project"
            ? JSON.stringify({ tasks: item.tasks, milestones: item.milestones }).slice(0, 24000)
            : JSON.stringify({
                description: item.details,
                activities: item.simulations.map((s) => s.name),
                exercises: item.exercises.map((e) => e.name),
              }).slice(0, 4000),
      };
  return {
    history,
    ...makePayload(
      { name: item.name, details: simulation?.details ?? item.details },
      canvas?.title ?? item.name,
      history,
      prompt,
      action.mode,
      undefined,
      extra,
    ),
  };
}
