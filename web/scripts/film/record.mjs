// Records the film on the public page from the real app: node scripts/film/record.mjs [bg|en|ko] [wide|tall]
// Without arguments it makes every version. Needs Chrome (or CHROME) and ffmpeg (or FFMPEG).
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import { openStage, sleep } from "./stage.mjs";
import { stories } from "./story.mjs";

const fps = 30;
const shapes = {
  wide: { width: 1120, height: 720, density: 2, output: [1680, 1080] },
  tall: { width: 390, height: 560, density: 3, output: [780, 1120] },
};
const target = fileURLToPath(new URL("../../public/film/", import.meta.url));
const chaptersFile = fileURLToPath(new URL("../../src/client/auth/film/chapters.json", import.meta.url));
const translations = JSON.parse(fs.readFileSync(new URL("../../src/client/i18n/translations.json", import.meta.url), "utf8"));
const now = () => Date.now() / 1000;
const ease = (n) => ((n = Math.min(1, Math.max(0, n))), n * n * (3 - 2 * n));

async function record(language, shape) {
  const { width, height, density } = shapes[shape];
  const tall = shape === "tall", s = stories[language];
  const word = (text) => (language === "bg" ? text : translations[text][language === "en" ? 0 : 1]);
  const stage = await openStage(language, () => ({ reply: s.reply, source: stage.stringLab(language) }));
  const { js, send, on } = stage;
  try {
    await perform();
  } catch (error) {
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("film-error.png", Buffer.from(data, "base64"));
    await stage.close();
    throw error;
  }

  async function perform() {
  const frames = [], moves = [], clicks = [], shots = [], cuts = [], marks = [];
  let mouse = tall ? [200, 420] : [640, 430], button = false;

  // Finding and using controls like a person does.
  const id = (name) => `[...document.querySelectorAll('[data-tutorial-id="${name}"]')].find((e) => e.getBoundingClientRect().width)`;
  const named = (selector, text) => `[...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.getBoundingClientRect().width && e.textContent.trim().startsWith(${JSON.stringify(text)}))`;
  const dialog = "document.querySelector('dialog[open]')";
  /** The long text of a form comes after its title. */
  const body = `[...${dialog}.querySelectorAll("textarea, input:not([type]), [contenteditable=true]")].filter((e) => e.getBoundingClientRect().height)[1]`;
  async function wait(expression) {
    for (let i = 0; i < 80; i++) {
      if (await js(`!!(${expression})`)) return;
      await sleep(80);
    }
    throw Error(`${language} ${shape}: not found: ${expression}`);
  }
  async function find(expression, [ax, ay] = [0.5, 0.5]) {
    await wait(expression);
    const hidden = await js(`(() => { const r = (${expression}).getBoundingClientRect(); return r.top < 60 || r.bottom > innerHeight - ${tall ? 130 : 10}; })()`);
    if (hidden) {
      await js(`(${expression}).scrollIntoView({ block: "center", behavior: "smooth" })`);
      await sleep(650);
    }
    return js(`(() => { const r = (${expression}).getBoundingClientRect(); return [r.x + r.width * ${ax}, r.y + r.height * ${ay}]; })()`);
  }
  const point = (type) => send("Input.dispatchMouseEvent", { type, x: mouse[0], y: mouse[1], button: button || type !== "mouseMoved" ? "left" : "none", buttons: button ? 1 : 0, clickCount: 1 });
  async function glide(to, seconds) {
    const from = mouse, start = now();
    seconds ??= Math.min(0.85, 0.35 + Math.hypot(to[0] - from[0], to[1] - from[1]) / 1400);
    moves.push({ start, end: start + seconds, from, to });
    while (now() < start + seconds) {
      const n = ease((now() - start) / seconds);
      mouse = [from[0] + (to[0] - from[0]) * n, from[1] + (to[1] - from[1]) * n];
      await point("mouseMoved");
      await sleep(16);
    }
    mouse = to;
    await point("mouseMoved");
  }
  async function click(expression, after = 450, spot) {
    // The control may still move, or something may cover it, so aim again like a person would.
    for (let tries = 0; ; tries++) {
      await glide(await find(expression, spot));
      await sleep(110);
      const under = await js(`(() => { const e = document.elementFromPoint(${mouse[0]}, ${mouse[1]}), target = ${expression}; return target.contains(e) || e?.contains(target) && e.closest("label, button, a") ? "" : e?.outerHTML.slice(0, 160) ?? "nothing"; })()`);
      if (!under) break;
      if (tries === 3) throw Error(`${language} ${shape}: ${expression} is covered by ${under}`);
      await js(`(${expression}).scrollIntoView({ block: "center", behavior: "smooth" })`);
      await sleep(500);
    }
    clicks.push(now());
    button = true;
    await point("mousePressed");
    await sleep(60);
    button = false;
    await point("mouseReleased");
    await sleep(after);
  }
  async function type(text, speed = 34) {
    for (const char of text) {
      await send("Input.insertText", { text: char });
      await sleep(speed);
    }
    await sleep(180);
  }
  /** Leaves the preparation out of the film. */
  async function cut(work) {
    const start = now();
    await work();
    cuts.push([start, now()]);
  }
  /** Moves the camera closer. A phone is already close. */
  async function look(expression, scale = 1.3, spot) {
    if (!expression || tall) return shots.push({ start: now(), at: [width / 2, height / 2], scale: 1 });
    shots.push({ start: now(), at: await find(expression, spot), scale });
  }
  const mark = (chapter) => marks.push({ chapter, start: now() });
  const put = (entries) => js(`(async () => { const w = await (await fetch("/api/workspace")).json(); for (const change of ${JSON.stringify(entries)}) {
    const old = w.library.items.find((e) => (change.id ? e.id === change.id : e.kind === change.kind && (!change.find || e.name === change.find)));
    const entry = { ...old, ...change.entry }; if (change.topic) entry.lessons = old.lessons.map((l) => l.name === change.topic ? { ...l, description: change.text } : l);
    const r = await fetch("/api/workspace", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: entry.id, version: w.library.versions[entry.id] ?? 0, entry }) }); if (!r.ok) throw Error(await r.text()); } })()`);
  async function reload(hash) {
    await send("Page.navigate", { url: "about:blank" });
    await send("Page.navigate", { url: stage.url + "#" + hash });
    await wait("document.querySelector('.summit main, .summit .s-main, .s-nav')");
    await sleep(700);
  }

  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: density, mobile: tall });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  await stage.account(language, s.name);
  await reload("home");
  await put([
    { kind: "profile", entry: { theme: "light", tutorial: { id: "mission-to-mars", version: 1, status: "skipped" } } },
    ...s.others.map(([name, tone, topics, done], i) => ({ id: "course-film-" + i, entry: { kind: "course", id: "course-film-" + i, name, details: "", tone, symbol: "book", url: "", pin: false, createdAt: Date.now() - 9e8 + i, lessons: topics.map((topic, n) => ({ id: "t" + n, name: topic, done: n < done })) } })),
  ]);
  await reload("home");

  let recording = true;
  on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    void send("Page.screencastFrameAck", { sessionId });
    if (!recording) return;
    const file = `${stage.folder}/frame-${frames.length}.jpg`;
    fs.writeFileSync(file, Buffer.from(data, "base64"));
    frames.push({ time: metadata.timestamp, file });
  });
  await send("Page.startScreencast", { format: "jpeg", quality: 93, maxWidth: width * density, maxHeight: height * density });
  await sleep(500);

  const first = now();
  mark("intro");
  await sleep(1500);

  mark("goal");
  if (tall) await click("document.querySelector('[aria-controls=\"workspace-sidebar\"][aria-expanded]:not(aside *)')", 500);
  await click(id("nav-personal"), 600);
  await click(id("record-create") + ".querySelector('button')", 350);
  await click(named(".s-popup button", word("Цел")), 500);
  await look(dialog, 1.3, [0.42, 0.2]);
  await type(s.goal);
  await click(body, 150, [0.3, 0.3]);
  await type(s.goalText, 24);
  await look();
  await click(id("form-save"), 900);
  await sleep(500);

  mark("learning");
  await click(id("nav-learning"), 900);
  await click(id("learning-create"), 500);
  await look(dialog, 1.3, [0.42, 0.2]);
  await type(s.course);
  await look(dialog, 1.3, [0.42, 0.8]);
  for (const topic of s.topics) {
    await click(named("dialog[open] .s-steps > button", word("Добави тема")), 160);
    await type(topic, 22);
  }
  await look();
  await click(id("form-save"), 900);
  await sleep(500);
  await cut(async () => {
    await put([{ kind: "course", find: s.course, topic: s.topics[1], text: s.topicText }]);
    const course = await js(`fetch("/api/workspace").then((r) => r.json()).then((w) => w.library.items.find((e) => e.name === ${JSON.stringify(s.course)}).id)`);
    await reload("learning/" + course);
  });
  await sleep(300);
  if (tall) await click(named(".summit button", word("Всички теми")), 500);
  await click(named(".summit a, .summit button", s.topics[1]), 900);
  await sleep(900);

  mark("lab");
  await click(id("learning-add-lab"), 600);
  await sleep(900);
  await click(id("form-save"), 300);
  const field = `document.querySelector('.ls-workspace textarea')`;
  await cut(async () => {
    await wait(field);
    await sleep(500);
  });
  await sleep(500);
  await look(field, 1.25);
  await click(field, 200);
  await type(s.prompt, 26);
  await click("document.querySelector('.ls-workspace form button[type=submit]')", 200);
  const simulation = id("lab-simulation");
  await cut(() => sleep(300));
  await wait(simulation);
  await sleep(700);
  await look();
  await sleep(700);
  if (await js(id("lab-ai") + "?.getAttribute('aria-expanded') === 'true'")) await click(id("lab-ai"), 600);
  // The visualization is in its own frame, so aim at its controls by their place.
  const frame = await js(`(() => { const r = (${simulation}).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()`);
  const inside = await labControls(frame);
  await glide(inside.from);
  button = true;
  await point("mousePressed");
  await glide(inside.to, 1.9);
  button = false;
  await point("mouseReleased");
  await sleep(900);
  await glide(inside.button);
  clicks.push(now());
  button = true;
  await point("mousePressed");
  button = false;
  await point("mouseReleased");
  await sleep(1700);

  mark("note");
  await click(id("record-menu") + ".querySelector('button')", 350);
  await click(named(".s-popup button", word("Добави бележка")), 600);
  await look(dialog, 1.15);
  await wait(dialog);
  // The first line becomes the title.
  await type(s.note + "\n" + s.noteText, 24);
  await look();
  await click(id("form-save"), 700);
  await cut(async () => {
    const note = await js(`fetch("/api/workspace").then((r) => r.json()).then((w) => w.library.items.find((e) => e.name === ${JSON.stringify(s.note)}).id)`);
    if (!(await js(`location.hash.includes(${JSON.stringify(note)})`))) await js(`location.hash = "knowledge/${note}"`);
    await sleep(900);
  });
  await sleep(900);
  await look(id("record-links"), 1.25);
  await glide(await find(id("record-links"), [0.25, 0.7]));
  await sleep(1400);
  await look();

  mark("project");
  await click(id("nav-engineering"), 800);
  await click(id("project-create"), 500);
  await look(dialog, 1.3, [0.42, 0.2]);
  await type(s.project);
  await look();
  await click(id("form-save"), 900);
  await cut(async () => {
    const project = await js(`fetch("/api/workspace").then((r) => r.json()).then((w) => w.library.items.find((e) => e.name === ${JSON.stringify(s.project)}).id)`);
    await put([{ id: project, entry: { details: s.projectText, todos: s.tasks.map((title, i) => ({ id: "film-" + i, title, summary: "", date: "", priority: "Medium", status: i ? "To do" : "In progress" })) } }]);
    await reload("engineering/" + project);
  });
  await sleep(900);
  await click(`document.querySelector('.s-task [role=checkbox]')`, 1300);
  await sleep(500);

  mark("finale");
  await click(id("nav-home"), 700);
  await glide(tall ? [330, 300] : [760, 560]);
  await sleep(2600);
  const last = now();
  recording = false;
  await send("Page.stopScreencast");

  /** Where the sliders and the button of the string are, read from the same document in a plain page. */
  async function labControls([x, y, w, h]) {
    const probe = `(async () => { const f = document.createElement("iframe"); f.style.cssText = "position:fixed;left:-9999px;top:0;width:${w}px;height:${h}px;border:0"; f.srcdoc = ${JSON.stringify(stage.stringLab(language))}; document.body.append(f); await new Promise((d) => (f.onload = d));
      const box = (q) => { const r = f.contentDocument.querySelector(q).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }; const out = { l: box("#l"), b: box("button") }; f.remove(); return out; })()`;
    let out;
    await cut(async () => (out = await js(probe)));
    const at = (box, share) => [x + box[0] + box[2] * share, y + box[1] + box[3] / 2];
    return { from: at(out.l, 0.97), to: at(out.l, 0.14), button: at(out.b, 0.5) };
  }

  // The time of the film without the cuts.
  const removed = (time) => cuts.reduce((sum, [a, b]) => sum + Math.min(b, Math.max(a, time)) - a, 0);
  const film = (time) => time - first - removed(time);
  const length = film(last);
  const real = (time) => cuts.reduce((at, [a, b]) => (at >= a ? at + (b - a) : at), time + first);
  const chapters = Object.fromEntries(marks.map(({ chapter, start }) => [chapter, Math.round(film(start) * 100) / 100]));
  console.log(language, shape, frames.length + " frames", length.toFixed(1) + " s", JSON.stringify(chapters));

  // Every frame of the film: the picture, the camera and the pointer.
  const [outWidth, outHeight] = shapes[shape].output;
  fs.mkdirSync(target, { recursive: true });
  const name = `${target}${language}-${shape}`;
  const ffmpeg = spawn(process.env.FFMPEG ?? "ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-tune", "animation", "-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", "-g", "60", name + ".mp4"], { stdio: ["pipe", "inherit", "inherit"] });
  stage.extra.set("/film-frame", (q, r) => r.writeHead(200, { "Content-Type": "image/jpeg" }).end(fs.readFileSync(frames[Number(new URL(q.url, "http://film").searchParams.get("n"))].file)));
  stage.extra.set("/film-done", async (q, r) => {
    const chunks = [];
    for await (const chunk of q) chunks.push(chunk);
    if (!ffmpeg.stdin.write(Buffer.concat(chunks))) await new Promise((done) => ffmpeg.stdin.once("drain", done));
    r.writeHead(204).end();
  });
  stage.extra.set("/film-table", (q, r) => r.writeHead(200, { "Content-Type": "text/html" }).end("<!doctype html><body></body>"));
  await send("Page.navigate", { url: stage.url + "film-table" });
  await sleep(300);
  await js(`{ const canvas = document.createElement("canvas"); canvas.width = ${outWidth}; canvas.height = ${outHeight}; document.body.append(canvas);
    window.pen = canvas.getContext("2d", { alpha: false }); pen.imageSmoothingQuality = "high"; window.shown = -1; }`);
  const camera = (time) => {
    let view = { at: [width / 2, height / 2], scale: 1 };
    for (const shot of shots) {
      if (time < shot.start) break;
      const n = ease((time - shot.start) / 0.9), mix = (a, b) => a + (b - a) * n;
      view = { at: [mix(view.at[0], shot.at[0]), mix(view.at[1], shot.at[1])], scale: mix(view.scale, shot.scale) };
    }
    const half = [width / view.scale / 2, height / view.scale / 2];
    return { scale: view.scale, x: Math.min(width - half[0], Math.max(half[0], view.at[0])) - half[0], y: Math.min(height - half[1], Math.max(half[1], view.at[1])) - half[1] };
  };
  const pointer = (time) => {
    let at = moves[0].from;
    for (const { start, end, from, to } of moves) {
      if (time < start) break;
      const n = ease((time - start) / (end - start));
      at = [from[0] + (to[0] - from[0]) * n, from[1] + (to[1] - from[1]) * n];
    }
    return at;
  };
  let index = 0;
  for (let i = 0; i < length * fps; i++) {
    const time = real(i / fps);
    while (index + 1 < frames.length && frames[index + 1].time <= time) index++;
    const view = camera(time), [px, py] = pointer(time);
    const tap = clicks.findLast((at) => at <= time);
    const data = { index, view, x: px, y: py, tap: tap && time - tap < 0.45 ? (time - tap) / 0.45 : null };
    await js(`(async () => { const { index, view, x, y, tap } = ${JSON.stringify(data)};
      if (shown !== index) { window.picture?.close(); window.picture = await createImageBitmap(await (await fetch("/film-frame?n=" + index)).blob()); shown = index; }
      const k = ${outWidth / width} * view.scale, d = picture.width / ${width};
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.drawImage(picture, view.x * d, view.y * d, ${width} / view.scale * d, ${height} / view.scale * d, 0, 0, ${outWidth}, ${outHeight});
      pen.setTransform(k, 0, 0, k, (x - view.x) * k, (y - view.y) * k);
      if (tap !== null) { pen.beginPath(); pen.arc(0, 0, 8 + 22 * tap, 0, 7); pen.fillStyle = "rgba(100,80,230," + 0.4 * (1 - tap) + ")"; pen.fill(); }
      if (${tall}) { pen.beginPath(); pen.arc(0, 0, tap !== null ? 12 : 14, 0, 7); pen.fillStyle = "rgba(25,30,60,.32)"; pen.fill(); pen.lineWidth = 2; pen.strokeStyle = "#fff"; pen.stroke(); }
      else { const p = new Path2D("M0 0L0 21L5.2 16.4L8.8 24.4L12.6 22.7L9.1 15L16 14.6Z"); pen.scale(1.15, 1.15); pen.lineWidth = 2.6; pen.lineJoin = "round"; pen.strokeStyle = "#fff"; pen.stroke(p); pen.fillStyle = "#14192e"; pen.fill(p); }
      const blob = await new Promise((done) => pen.canvas.toBlob(done, "image/jpeg", 0.95));
      await fetch("/film-done", { method: "POST", body: blob }); })()`);
  }
  ffmpeg.stdin.end();
  await new Promise((done) => ffmpeg.on("close", done));
  await stage.close();
  const poster = spawn(process.env.FFMPEG ?? "ffmpeg", ["-y", "-loglevel", "error", "-ss", "0.5", "-i", name + ".mp4", "-frames:v", "1", "-c:v", "libwebp", "-quality", "82", name + ".webp"], { stdio: "inherit" });
  await new Promise((done) => poster.on("close", done));
  const all = fs.existsSync(chaptersFile) ? JSON.parse(fs.readFileSync(chaptersFile, "utf8")) : {};
  all[`${language}-${shape}`] = { ...chapters, end: Math.round(length * 100) / 100 };
  fs.writeFileSync(chaptersFile, JSON.stringify(all, null, 2) + "\n");
  }
}

const [language, shape] = process.argv.slice(2);
for (const l of language ? [language] : Object.keys(stories)) for (const f of shape ? [shape] : Object.keys(shapes)) await record(l, f);
process.exit(0);
