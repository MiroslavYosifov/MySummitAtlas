"use client";

import { t as uiText } from "../../i18n";
import type { LabState } from "@/shared/labs/types";

export const message = (e: unknown) =>
  e instanceof Error ? uiText(e.message) : uiText("Неуспешна връзка с Labs.");

export async function request(
  url: string,
  body?: object,
  signal?: AbortSignal,
  stream?: (text: string) => void,
): Promise<LabState> {
  const resp = await fetch(url, {
    cache: "no-store",
    signal,
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (
    resp.body &&
    resp.headers.get("content-type")?.includes("text/event-stream")
  ) {
    const reader = resp.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const lines = (rest + value).split("\n");
      rest = lines.pop() || "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const d = JSON.parse(line.slice(5));
        if (d.text) stream?.(d.text);
        if (d.result?.card) return d.result;
        if (d.result?.error) throw Error(d.result.error);
      }
    }
    throw Error(uiText("Непълен отговор. Обнови платното."));
  }
  const data = (await resp.json().catch(() => null)) as
    | (LabState & { error?: string })
    | null;
  if (!resp.ok || !data?.card)
    throw Error(data?.error || uiText("Няма връзка с Labs. Обнови платното."));
  return data;
}
