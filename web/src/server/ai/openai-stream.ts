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
