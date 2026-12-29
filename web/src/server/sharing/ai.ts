import { sharedAction, type SharedAction } from "@/shared/contracts/labs";
import type { SharedItem } from "@/shared/sharing";
import type { History } from "@/shared/labs/types";
import type { AIFeature } from "../ai/run";
import { applyReply, tutorPrompt } from "../labs/chat";
import { lastSource } from "../labs/history";
import { Refusal } from "../refusal";
import { findSharedItem, shareExists } from "./repository";

function sharedPrompt(item: SharedItem, action: SharedAction) {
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
export const sharedChat: AIFeature<SharedAction> = {
  action: sharedAction,
  async begin({ db, usage }, a) {
    const item = await findSharedItem(db, a.token);
    const task = item && sharedPrompt(item, a);
    if (!task) throw new Refusal("not_found", "Линкът не е активен.");
    const { history, prompt } = task;
    // Charge the viewer, never the publisher. No workspace or canvas writes.
    return {
      prompt,
      eligible: shareExists(a.token),
      async finish(reply, settle) {
        const { cost, error } = applyReply(reply, history, a.prompt, a.mode);
        await settle(cost);
        if (error) throw new Refusal("ai_failed", error);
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
