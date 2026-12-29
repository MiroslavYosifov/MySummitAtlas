import type { ErrorCode } from "@/shared/contracts/errors";
import type { Model, Options } from "@/shared/labs/models";
import type { ModelCheck } from "@/shared/labs/types";

/** One request to a model, independent of the company that runs it. */
export type Prompt = {
  /** Short name of the answer format. */
  name: string;
  model: Model;
  effort: Options["effort"];
  instructions: string;
  input: string;
  /** Data URL of a picture sent with the input. */
  image?: string;
  /** JSON Schema of the answer. */
  schema: object;
  maxOutput: number;
  stream?: boolean;
};

/** Costs are in microdollars. A null cost is unknown, so the reservation stays in the limit. */
export type Reply =
  | { cost: number | null; error: null; text: string; refusal?: string }
  | { cost: number | null; error: string };

/** The provider did not answer. */
export type Failure = { cost: number | null; error: string; code: ErrorCode };

export type Prepared = { model: Model; body: string; stream: boolean; reserve: number };

export interface Provider {
  /** Build the request and the highest cost it can have. */
  prepare(prompt: Prompt): Prepared;
  /** Never throws and never retries, because an interrupted request may already be charged. */
  generate(
    prepared: Prepared,
    options: { request: string; signal: AbortSignal; notify: (text: string) => void },
  ): Promise<{ reply: Reply } | { failure: Failure }>;
  check(model?: Model): Promise<ModelCheck>;
}

/** A JSON Schema object where every property is required and no others are allowed. */
export const objectSchema = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
