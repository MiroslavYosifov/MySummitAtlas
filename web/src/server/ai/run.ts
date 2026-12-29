import type { SQL } from "drizzle-orm";
import type { ZodType, ZodTypeDef } from "zod";
import type { Usage } from "@/shared/labs/types";
import type { Database } from "../db/transaction";
import { Refusal } from "../refusal";
import type { Budget, Settle } from "./budget";
import type { Prompt, Provider, Reply } from "./provider";

/** What a feature knows about the person asking. */
export type AIContext = { db: Database; owner: string; usage: () => Promise<Usage> };

export type Task = {
  prompt: Prompt;
  /** Checked in the statement that reserves the cost, so a stale request is never paid for. */
  eligible?: SQL;
  /** Read the reply. Call `settle` exactly once, before returning or refusing. */
  finish: (reply: Reply, settle: Settle) => Promise<unknown>;
};

/** One thing the AI can do: the request it accepts and the task it turns that into. */
export type AIFeature<Action extends { request: string }> = {
  action: ZodType<Action, ZodTypeDef, unknown>;
  begin: (context: AIContext, action: Action) => Promise<Task>;
};

type Run = (signal: AbortSignal, notify?: (text: string) => void) => Promise<unknown>;

/**
 * Reserve the cost, then return the function that calls the model. A refused reservation
 * is reported before any response starts, also when the answer is streamed.
 */
export async function startTask(provider: Provider, budget: Budget, request: string, task: Task): Promise<Run> {
  const prepared = provider.prepare(task.prompt);
  const settle = await budget.reserve(request, prepared.reserve, task.eligible);
  return async (signal, notify = () => {}) => {
    const result = await provider.generate(prepared, { request, signal, notify });
    if ("reply" in result) return task.finish(result.reply, settle);
    const { cost, error, status } = result.failure;
    await settle(cost);
    throw new Refusal(error, status);
  };
}
