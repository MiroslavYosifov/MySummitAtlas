import { z } from "zod";
import { models, standard } from "@/shared/labs/models";
import { accessFor, budgetFor } from "../ai/budget";
import { features, type FeatureName } from "../ai/features";
import { openai } from "../ai/openai";
import { startTask, type AIFeature } from "../ai/run";
import type { Database } from "../db/transaction";
import { eventStream } from "../http/event-stream";
import { bodyLimits, parseJson, readBody, trustedJson } from "../http/guard";
import { json } from "../http/respond";
import { Refusal } from "../refusal";
import { canvasAction, cardKey } from "./actions";
import { changeCanvas, findCover, requireActivity, viewCanvas } from "./service";

type User = { userId: string; email: string } | null;
type Settings = { DB?: Database; OPENAI_API_KEY?: string; LABS_OWNER_EMAIL?: string };

const modelCheck = z.object({ op: z.literal("check"), model: z.enum(models).optional() }).strict();

function parse<Output>(schema: z.ZodType<Output, z.ZodTypeDef, unknown>, input: unknown) {
  const checked = schema.safeParse(input);
  if (!checked.success) throw new Refusal("Провери името, текста и размера на кода.");
  return checked.data;
}

/** Send the result, or the reason why the request was refused. */
async function respond(work: () => Promise<unknown>) {
  try {
    const result = await work();
    return result instanceof Response ? result : json(result);
  } catch (error) {
    if (error instanceof Refusal) return json({ error: error.message }, error.status);
    throw error;
  }
}

async function readAction(req: Request) {
  if (req.method !== "POST" || !trustedJson(req)) throw new Refusal("Заявката е отказана.", 403);
  const raw = await readBody(req, bodyLimits.labs);
  if (raw === null) throw new Refusal("Платното е прекалено голямо.", 413);
  const input = parseJson(raw);
  if (input === undefined) throw new Refusal("Невалидни данни.");
  return { input, op: (input as { op?: unknown } | null)?.op };
}

const isFeature = (op: unknown): op is FeatureName => typeof op === "string" && Object.hasOwn(features, op);

export async function handleLab(req: Request, user: User, settings: Settings, send: typeof fetch = fetch) {
  if (!user?.userId) return json({ error: "Влез отново в MySummitAtlas." }, 401);
  const db = settings.DB;
  if (!db) return json({ error: "Липсва връзка с базата на Labs." }, 503);
  const apiKey = settings.OPENAI_API_KEY?.trim() ?? "";
  const access = accessFor(user.email, settings.LABS_OWNER_EMAIL, !!apiKey);
  const budget = budgetFor(db, user, settings.LABS_OWNER_EMAIL);
  const context = { db, owner: user.userId, access, usage: budget.usage };

  /** The provider, only for accounts that may use AI. */
  function provider() {
    if (access === "ready") return openai(apiKey, send);
    throw new Refusal(
      access === "no-key" ? "Свържи проекта с OpenAI, за да използваш чата." : "AI не е свързан.",
      403,
    );
  }

  async function read() {
    const query = new URL(req.url).searchParams;
    if (query.get("lesson") === "access")
      return { access, model: standard.model, usage: access === "ready" ? await budget.usage() : null };
    if (query.has("cover")) return findCover(context, query.getAll("cover"));
    const id = cardKey.safeParse(query.get("card"));
    if (!id.success) throw new Refusal("Задачата не е намерена в Labs.", 404);
    await requireActivity(db!, context.owner, id.data);
    return viewCanvas(context, id.data, query.get("canvas"));
  }
  if (req.method === "GET") return respond(read);

  return respond(async () => {
    const { input, op } = await readAction(req);
    if (op === "check") {
      const { model } = parse(modelCheck, input);
      return { status: await provider().check(model) };
    }
    if (!isFeature(op)) return changeCanvas(context, parse(canvasAction, input));

    // The registry pairs each action with its own feature, which the union type cannot express.
    const feature = features[op] as unknown as AIFeature<{ request: string }>;
    const action = parse(feature.action, input);
    const ai = provider();
    const task = await feature.begin(context, action);
    const run = await startTask(ai, budget, action.request, task);
    if (!task.prompt.stream) return run(req.signal);
    return eventStream((push, signal) =>
      respond(() => run(AbortSignal.any([signal, req.signal]), push)),
    );
  });
}
