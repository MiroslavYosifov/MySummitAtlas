import { z } from "zod";
import type { SharedItem } from "@/shared/sharing";
import { MAX_PROMPT, MAX_SOURCE, size, type History } from "@/shared/labs/types";
import { languages } from "@/shared/languages";
import type { AIFeature } from "../ai/run";
import { applyReply, tutorPrompt } from "../labs/chat";
import { lastSource } from "../labs/history";
import { Refusal } from "../refusal";
import { findSharedItem, shareExists } from "./repository";

const action = z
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

type Action = z.infer<typeof action>;

function sharedPrompt(item: SharedItem, action: Action) {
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
    prompt: tutorPrompt(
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

/** Questions about a published item. Edits stay in the viewer's browser. */
export const sharedChat: AIFeature<Action> = {
  action,
  async begin({ db, usage }, a) {
    const item = await findSharedItem(db, a.token);
    const task = item && sharedPrompt(item, a);
    if (!task) throw new Refusal("Линкът не е активен.", 404);
    const { history, prompt } = task;
    // Charge the viewer, never the publisher. No workspace or canvas writes.
    return {
      prompt,
      eligible: shareExists(a.token),
      async finish(reply, settle) {
        const { cost, error } = applyReply(reply, history, a.prompt, a.mode);
        await settle(cost);
        if (error) throw new Refusal(error, 502);
        const turn = history.turns.at(-1)!;
        return {
          reply: turn.reply,
          source: turn.version ? lastSource(history) : undefined,
          usage: await usage(),
        };
      },
    };
  },
};
