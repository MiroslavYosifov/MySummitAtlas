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
  if ((selection || item.kind === "lab") && !canvas) return null;
  const source = action.draft ?? canvas?.source ?? item.details;
  const history: History = { turns: [], versions: [] };
  if (source) history.versions.push({ n: 1, label: "Copy", source, time: 0 });
  const prompt = action.prompt;
  const extra =
    item.kind === "project"
      ? {
          language: action.language,
          field: "project description",
          context: JSON.stringify({ tasks: item.tasks, milestones: item.milestones }).slice(0, 24000),
        }
      : undefined;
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
