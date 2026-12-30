// Runs the real app for the recording: the client in Chrome, the server handlers on a disposable database.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { testDatabase } from "../../tests/postgres.mjs";

const web = fileURLToPath(new URL("../../", import.meta.url)).replaceAll("\\", "/").replace(/\/$/, "");
const out = fs.mkdtempSync(path.join(os.tmpdir(), "summit-film-")).replaceAll("\\", "/");
const chromePath = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function bundle() {
  const { build } = createRequire(web + "/package.json")("esbuild");
  const styles = [...fs.readFileSync(web + "/src/app/page.tsx", "utf8").matchAll(/import "@\/(client\/styles\/[^"]+)"/g)];
  const common = { bundle: true, alias: { "@": web + "/src" }, nodePaths: [web + "/node_modules"], logLevel: "error" };
  await build({
    ...common,
    stdin: {
      resolveDir: web + "/src",
      loader: "tsx",
      contents: `import "./client/styles/globals.css";
${styles.map(([, file]) => `import "./${file}";`).join("\n")}
import { createRoot } from "react-dom/client";
import Hub from "./client/workspace/Hub";
const initial = await (await fetch("/api/workspace")).json();
createRoot(document.getElementById("root")).render(<Hub initial={initial} />);`,
    },
    outdir: out + "/client",
    entryNames: "app",
    format: "esm",
    splitting: true,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    external: ["/favicon.svg", "/hub/*", "/*.woff2"],
    tsconfig: web + "/tsconfig.json",
  });
  const stub = (filter, contents) => ({ name: String(filter), setup: (b) => b.onLoad({ filter }, () => ({ contents, loader: "ts" })) });
  fs.writeFileSync(out + "/none.js", "");
  await build({
    ...common,
    alias: { ...common.alias, "server-only": out + "/none.js" },
    stdin: {
      resolveDir: web + "/src",
      contents: `export * as workspace from "./server/workspace/api"; export * as plan from "./server/plan/api";
export * as labs from "./server/labs/api"; export * as share from "./server/sharing/api"; export { stringLab } from "./client/auth/film/string";`,
    },
    platform: "node",
    format: "esm",
    outfile: out + "/server.mjs",
    banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
    plugins: [
      stub(/server[\\/]auth[\\/]session\.ts$/, "export const getWorkspaceUser = async () => globalThis.filmUser; export const requestUser = getWorkspaceUser; export const requestOwner = async () => globalThis.filmUser.userId; export const identity = requestOwner;"),
      stub(/server[\\/]db[\\/]index\.ts$/, "export const getDb = () => globalThis.filmDb;"),
    ],
  });
  return import(pathToFileURL(out + "/server.mjs").href);
}

/** The AI answer is written in advance and streamed, so the recording costs nothing and always looks the same. */
function scriptedAI(answer) {
  const real = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (!String(url).startsWith("https://api.openai.com/")) return real(url, options);
    if (String(url).includes("/models")) return Response.json({ id: String(url).split("/").pop(), data: [] });
    const text = JSON.stringify(answer()), cut = text.indexOf('","source"');
    const send = (event) => new TextEncoder().encode("data: " + JSON.stringify(event) + "\n\n");
    return new Response(
      new ReadableStream({
        async start(stream) {
          await sleep(900);
          for (let i = 0; i < cut; i += 5) {
            stream.enqueue(send({ type: "response.output_text.delta", delta: text.slice(i, Math.min(cut, i + 5)) }));
            await sleep(45);
          }
          stream.enqueue(send({ type: "response.output_text.delta", delta: text.slice(cut) }));
          stream.enqueue(send({ type: "response.completed", response: { status: "completed", usage: { input_tokens: 900, output_tokens: 1500 }, output: [{ type: "message", content: [{ type: "output_text", text }] }] } }));
          stream.close();
        },
      }),
      { headers: { "Content-Type": "text/event-stream" } },
    );
  };
}

const types = { ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
export async function openStage(language, answer) {
  process.env.OPENAI_API_KEY = "film";
  process.env.LABS_OWNER_EMAIL = "film@example.test";
  scriptedAI(answer);
  const api = await bundle();
  const extra = new Map();
  async function handle(q, r) {
    const { pathname } = new URL(q.url, "http://film");
    if (pathname.startsWith("/api/")) {
      const chunks = [];
      for await (const chunk of q) chunks.push(chunk);
      const run = api[pathname.split("/")[2]]?.[q.method];
      if (!run) return r.writeHead(404).end("{}");
      const reply = await run(new Request("http://" + q.headers.host + q.url, { method: q.method, headers: q.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }));
      r.writeHead(reply.status, Object.fromEntries(reply.headers));
      if (reply.body) for await (const chunk of reply.body) r.write(chunk);
      return r.end();
    }
    if (extra.has(pathname)) return extra.get(pathname)(q, r);
    if (pathname === "/")
      return r.writeHead(200, { "Content-Type": "text/html" }).end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/app.css"><body><div id="root"></div><script type="module" src="/app.js"></script>');
    const file = [out + "/client" + pathname, web + "/public" + pathname].find((f) => fs.existsSync(f));
    if (!file) return r.writeHead(404).end();
    r.writeHead(200, { "Content-Type": types[path.extname(file)] ?? "application/octet-stream" }).end(fs.readFileSync(file));
  }
  const server = http.createServer((q, r) => handle(q, r).catch((error) => { console.error(error); r.destroy(); }));
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const chrome = spawn(chromePath, ["--headless=new", "--no-first-run", "--hide-scrollbars", "--disable-site-isolation-trials", "--disable-features=IsolateSandboxedIframes,IsolateOrigins,site-per-process", "--lang=" + language, "--remote-debugging-port=0", "--user-data-dir=" + out + "/profile", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const socket = await new Promise((done) => {
    let text = "";
    chrome.stderr.on("data", (d) => { const m = (text += d).match(/ws:\/\/\S+/); if (m) done(new URL(m[0])); });
  });
  const pages = await (await fetch(`http://${socket.host}/json`)).json();
  const ws = new WebSocket(pages.find((p) => p.type === "page").webSocketDebuggerUrl);
  await new Promise((done) => (ws.onopen = done));
  let id = 0;
  const waiting = new Map(), listeners = new Map();
  ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) waiting.get(message.id)?.(message.result ?? message);
    else listeners.get(message.method)?.(message.params);
  };
  const send = (method, params = {}) => new Promise((done) => { waiting.set(++id, done); ws.send(JSON.stringify({ id, method, params })); });
  const on = (method, run) => listeners.set(method, run);
  await send("Page.enable");
  await send("Runtime.enable");
  on("Runtime.exceptionThrown", (p) => console.error("PAGE", p.exceptionDetails.exception?.description));
  const js = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (exceptionDetails) throw Error(exceptionDetails.exception?.description);
    return result?.value;
  };
  return {
    send, on, js, extra, folder: out, stringLab: api.stringLab, url: `http://127.0.0.1:${server.address().port}/`,
    /** A new empty account with an empty database. */
    async account(language, name) {
      globalThis.filmDb = await testDatabase({ after() {} });
      globalThis.filmUser = { userId: "film", email: "film@example.test", fullName: name, language, tutorialRegistration: true, freshStart: true };
    },
    async close() {
      chrome.kill();
      server.close();
      await sleep(500);
      try { fs.rmSync(out, { recursive: true, force: true }); } catch {}
    },
  };
}
