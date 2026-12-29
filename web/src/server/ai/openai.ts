import { z } from "zod";
import { rates, type Model } from "@/shared/labs/models";
import { MODEL, size, type ModelCheck } from "@/shared/labs/types";
import { collect } from "./openai-stream";
import type { ErrorCode } from "@/shared/contracts/errors";
import type { Failure, Prepared, Prompt, Provider, Reply } from "./provider";

const endpoint = "https://api.openai.com/v1/";
const timeout = 145_000;

export function prepare(prompt: Prompt): Prepared {
  const { model, input, image, maxOutput, stream = false } = prompt;
  const body = JSON.stringify({
    model,
    stream,
    store: false,
    reasoning: { effort: prompt.effort },
    service_tier: "default",
    instructions: prompt.instructions,
    input: image
      ? [
          {
            role: "user",
            content: [
              { type: "input_text", text: input },
              { type: "input_image", image_url: image, detail: "low" },
            ],
          },
        ]
      : input,
    max_output_tokens: maxOutput,
    text: { format: { type: "json_schema", name: prompt.name, strict: true, schema: prompt.schema } },
  });
  // Reserve conservatively before dispatch, using UTF-8 bytes as an upper
  // estimate of input tokens and accounting for framing and cache writes.
  const r = rates[model];
  const inputTokens = size(body) - (image?.length || 0) + (image ? 16000 : 2000);
  return { model, body, stream, reserve: Math.ceil(inputTokens * r.input * 1.25 + maxOutput * r.output) };
}

const count = z.number().int().nonnegative().max(2_000_000);
const responseSchema = z.object({
  status: z.string().optional(),
  usage: z
    .object({
      input_tokens: count,
      output_tokens: count,
      input_tokens_details: z
        .object({ cached_tokens: count.optional(), cache_write_tokens: count.optional() })
        .nullish(),
    })
    .nullish(),
  output: z
    .array(
      z.object({
        type: z.string(),
        content: z
          .array(
            z.object({
              type: z.string(),
              text: z.string().optional(),
              refusal: z.string().optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});
export function readReply(raw: unknown, model: Model): Reply {
  const r = rates[model];
  const result = responseSchema.safeParse(raw);
  if (!result.success)
    return { cost: null, error: "Непознат отговор от OpenAI. Платното остана непроменено." };
  const { status, usage, output } = result.data;
  const cached = Math.min(usage?.input_tokens || 0, usage?.input_tokens_details?.cached_tokens || 0);
  const writes = usage?.input_tokens_details?.cache_write_tokens || 0;
  const cost = usage
    ? Math.ceil(
        (usage.input_tokens - cached) * r.input +
          cached * r.cache +
          writes * r.input * 0.25 +
          usage.output_tokens * r.output,
      )
    : null;
  if (status !== "completed")
    return {
      cost,
      error:
        "Генерирането не завърши. Раздели задачата на по-малки стъпки. Запазената версия е непокътната.",
    };
  const parts = output?.filter((m) => m.type === "message").flatMap((m) => m.content || []) || [];
  const refusal = parts.find((p) => p.type === "refusal")?.refusal;
  const text = parts
    .filter((p) => p.type === "output_text")
    .map((p) => p.text)
    .join("");
  return { cost, text, refusal, error: null };
}
function apiError(status: number, code?: string) {
  if (status === 401)
    return "OpenAI отхвърли ключа. Ако е изтекъл, замени OPENAI_API_KEY в настройките на сайта и провери връзката отново.";
  if (status === 403) return "Провери правата за Responses API и достъпа на проекта до избрания модел.";
  if (
    status === 402 ||
    code === "insufficient_quota" ||
    code === "credit_balance_exhausted" ||
    code?.endsWith("spend_limit_exceeded")
  )
    return "Провери наличните API кредити и лимитите за разход в OpenAI Platform.";
  if (status === 429) return "Достигнат е лимит на заявките. Изчакай и провери лимитите на API проекта.";
  if (status === 404) return "Избраният модел не е достъпен за този API проект.";
  return "OpenAI не изпълни заявката. Запазеният код е непроменен.";
}

// Model metadata can be checked without generating text or transmitting workspace data.
// A key with only Responses write access might not be allowed to read model metadata.
async function checkModel(key: string, send: typeof fetch, model: Model = MODEL): Promise<ModelCheck> {
  try {
    const res = await send(endpoint + "models/" + model, {
      method: "GET",
      headers: { Authorization: "Bearer " + key.trim() },
      redirect: "error",
      signal: AbortSignal.timeout(8500),
    });
    if (res.status === 401) return "rejected";
    if (res.status === 403) return "denied";
    if (res.status === 404) return "missing";
    if (res.status === 429) return "limited";
    if (res.ok && ((await res.json()) as { id?: unknown })?.id === model) return "available";
  } catch {
    // Transport errors and provider error bodies must never be shown to the user.
  }
  return "unreachable";
}

export function openai(apiKey: string, send: typeof fetch = fetch): Provider {
  const key = apiKey.trim();
  return {
    prepare,
    check: (model) => checkModel(key, send, model),
    async generate({ model, body, stream }, { request, signal, notify }) {
      const failure = (cost: number | null, error: string, code: ErrorCode): { failure: Failure } => ({
        failure: { cost, error, code },
      });
      let response: Response, data: unknown;
      try {
        response = await send(endpoint + "responses", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + key,
            "X-Client-Request-Id": request,
          },
          body,
          signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
          redirect: "error",
        });
        data =
          response.ok && stream && response.headers.get("content-type")?.includes("text/event-stream")
            ? await collect(response, notify)
            : await response.json().catch(() => null);
      } catch {
        // The provider may already have processed the call. Don't assume zero cost.
        return failure(
          null,
          "Връзката с OpenAI прекъсна. Заделеният разход остава в лимита до края на месеца. Провери API Usage.",
          "ai_interrupted",
        );
      }
      if (response.ok) return { reply: readReply(data, model) };
      const code = (data as { error?: { code?: unknown } } | null)?.error?.code;
      return failure(
        response.status >= 500 || response.status === 408 ? null : 0,
        apiError(response.status, typeof code === "string" ? code : undefined),
        response.status === 429 ? "ai_rate_limited" : "ai_failed",
      );
    },
  };
}
