import type { ErrorCode } from "@/shared/contracts/errors";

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
        .catch(() => emit({ result: { error: "Заявката прекъсна. Обнови платното.", code: "ai_interrupted" satisfies ErrorCode } }))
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
