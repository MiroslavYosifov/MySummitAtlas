import type {
  AccessResponse, CanvasAction, ChatAction, CheckResponse, LessonAction, SharedAction, SharedResponse,
} from "@/shared/contracts/labs";
import type { LessonInput, LessonResult } from "@/shared/labs/lesson";
import type { Model } from "@/shared/labs/models";
import type { LabCover, LabState } from "@/shared/labs/types";
import { currentLanguage, t } from "../i18n";
import { ApiFailure, call, send } from "./http";

const path = "/api/labs";

/** The text to show for any failed request to Labs. */
export function labMessage(error: unknown) {
  if (error instanceof ApiFailure) return t(error.text || "Няма връзка с Labs. Обнови платното.");
  return error instanceof Error ? t(error.message) : t("Неуспешна връзка с Labs.");
}

type StreamEvent = { text?: string; result?: Partial<LabState> & { error?: string } };

/** Read an answer that arrives in parts. Its last event holds the canvas or the failure. */
async function readStream(body: ReadableStream<Uint8Array>, onText?: (text: string) => void) {
  const reader = body.pipeThrough(new TextDecoderStream() as TransformStream<Uint8Array, string>).getReader();
  let rest = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const lines = (rest + value).split("\n");
    rest = lines.pop() || "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const { text, result }: StreamEvent = JSON.parse(line.slice(5));
      if (text) onText?.(text);
      if (result?.card) return result as LabState;
      if (result?.error) throw Error(result.error);
    }
  }
  throw Error(t("Непълен отговор. Обнови платното."));
}

async function canvasRequest(
  url: string,
  body?: CanvasAction | ChatAction,
  signal?: AbortSignal,
  onText?: (text: string) => void,
): Promise<LabState> {
  const response = await send(url, { body, signal });
  if (response.body && response.headers.get("content-type")?.includes("text/event-stream"))
    return readStream(response.body, onText);
  const data: LabState | null = await response.json().catch(() => null);
  if (!data?.card) throw Error(t("Няма връзка с Labs. Обнови платното."));
  return data;
}

export function loadCanvas(card: string, canvas?: string, signal?: AbortSignal) {
  const query = "?card=" + encodeURIComponent(card) + (canvas ? "&canvas=" + encodeURIComponent(canvas) : "");
  return canvasRequest(path + query, undefined, signal);
}
export const changeCanvas = (action: CanvasAction) => canvasRequest(path, action);
/** Ask the AI. `onText` receives the answer while it is being written. */
export const sendChat = (action: ChatAction, signal?: AbortSignal, onText?: (text: string) => void) =>
  canvasRequest(path, action, signal, onText);

export const checkModel = (model: Model, signal?: AbortSignal) =>
  call<CheckResponse | null>(path, { body: { op: "check", model }, signal });

/** Whether this account can use AI, and how much of its allowance is left. */
export const loadAccess = (signal?: AbortSignal) => call<AccessResponse>(path + "?lesson=access", { signal });

export function runLesson(input: LessonInput, signal?: AbortSignal) {
  const body: LessonAction = { op: "lesson", request: crypto.randomUUID(), language: currentLanguage(), input };
  return call<LessonResult>(path, { body, signal });
}

export function askShared(action: Omit<SharedAction, "op" | "request" | "language">) {
  const body: SharedAction = { op: "shared", request: crypto.randomUUID(), language: currentLanguage(), ...action };
  return call<SharedResponse>(path, { body });
}

export const findCover = (cards: string[], signal?: AbortSignal) =>
  call<LabCover>(path + "?" + new URLSearchParams(cards.map((id) => ["cover", id])), { signal });
