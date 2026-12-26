// Forward only the reply text. Never relay provider metadata, credentials or partial code.
export async function collect(res: Response, notify: (s: string) => void) {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "",
    json = "",
    last = "";
  for (;;) {
    const { done, value } = await reader.read();
    pending += value || "";
    const lines = pending.split("\n");
    pending = done ? "" : lines.pop() || "";
    for (const line of lines) {
      if (!line.startsWith("data:") || line.includes("[DONE]")) continue;
      const e = JSON.parse(line.slice(5));
      if (
        e.type === "response.completed" ||
        e.type === "response.incomplete" ||
        e.type === "response.failed"
      ) {
        void reader.cancel().catch(() => {});
        return e.response;
      }
      if (e.type !== "response.output_text.delta") continue;
      json += e.delta;
      if (json.length > 300000) throw Error();
      const match = json.match(/^\s*\{\s*"reply"\s*:\s*"((?:[^"\\]|\\.)*)/);
      if (match)
        try {
          const current = JSON.parse('"' + match[1] + '"').slice(0, 5000);
          if (current !== last) {
            last = current;
            notify(last);
          }
        } catch {}
    }
    if (done) throw Error();
  }
}
export function eventStream(fn: (push: (s: string) => void, signal: AbortSignal) => Promise<Response>) {
  const abort = new AbortController();
  const stream = new ReadableStream({
    start(controller) {
      const enc = new TextEncoder();
      const emit = (data: object) => {
        if (!abort.signal.aborted)
          controller.enqueue(enc.encode("data: " + JSON.stringify(data) + "\n\n"));
      };
      void fn((text) => emit({ text }), abort.signal)
        .then(async (r) => emit({ result: await r.json() }))
        .catch(() => emit({ result: { error: "Заявката прекъсна. Обнови платното." } }))
        .finally(() => {
          if (!abort.signal.aborted) controller.close();
        });
    },
    cancel() {
      abort.abort();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
