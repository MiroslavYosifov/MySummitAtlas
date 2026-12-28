"use client";

import { coverImage, preview, type LabCover } from "@/shared/labs/types";
import { request } from "./studio/client";

// The shape of the picture on a lab card.
const WIDTH = 1040;
const HEIGHT = 423;
const SETTLE = 1500;
const TIMEOUT = 12_000;

/* Runs inside the sandboxed preview, before the visualization's own code. The
   frame has an opaque origin, so only it can read its own page: it redraws the
   page as an SVG image and posts the finished picture back. */
function camera(token: string, width: number, height: number, settle: number) {
  const getContext = HTMLCanvasElement.prototype.getContext as (
    this: HTMLCanvasElement,
    type: string,
    options?: object,
  ) => unknown;
  // WebGL clears its buffer after each frame unless it is asked to keep it.
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, options?: object) {
    return getContext.call(this, type, /webgl/.test(type) ? { ...options, preserveDrawingBuffer: true } : options);
  } as typeof HTMLCanvasElement.prototype.getContext;

  const ready = (image: HTMLImageElement) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      image.onload = () => resolve(image);
      image.onerror = reject;
    });

  function css() {
    let text = "";
    for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets])
      for (const rule of sheet.cssRules) text += rule.cssText + "\n";
    // The page is no longer the root of the document once it is inside the SVG.
    return text.replace(/:root\b/g, "html") + "*,*::before,*::after{animation:none!important;transition:none!important}";
  }

  function copyPage() {
    const page = document.documentElement;
    const originals = [page, ...page.querySelectorAll<HTMLElement>("*")];
    const copy = page.cloneNode(true) as HTMLElement;
    const copies = [copy, ...copy.querySelectorAll<HTMLElement>("*")];
    const twin = new Map(originals.map((node, i) => [node as Element, copies[i]]));
    // Keep moving elements where they are now, not at the start of their animation.
    for (const animation of document.getAnimations()) {
      const effect = animation.effect as KeyframeEffect | null;
      const node = effect?.target;
      const target = node && !effect.pseudoElement && twin.get(node);
      if (!target) continue;
      const style = getComputedStyle(node);
      for (const frame of effect.getKeyframes())
        for (const key of Object.keys(frame)) {
          const name = key.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase());
          const value = style.getPropertyValue(name);
          if (value) target.style.setProperty(name, value, "important");
        }
    }
    const root = getComputedStyle(page);
    if (root.backgroundImage === "none" && /^(transparent|rgba\(.*, 0\))$/.test(root.backgroundColor))
      copy.style.background = getComputedStyle(document.body).background;
    copy.style.height = "100%";
    copy.style.display = "flow-root";
    originals.forEach((node, i) => {
      const target = copies[i];
      if (node instanceof HTMLCanvasElement) {
        const image = document.createElement("img");
        for (const { name, value } of node.attributes)
          if (name !== "width" && name !== "height") image.setAttribute(name, value);
        // Rules written for "canvas" would not reach the image that replaces it.
        const style = getComputedStyle(node);
        for (const name of style) image.style.setProperty(name, style.getPropertyValue(name));
        try {
          image.src = node.toDataURL();
        } catch {}
        target.replaceWith(image);
      } else if (node instanceof HTMLInputElement) {
        target.setAttribute("value", node.value);
        target.toggleAttribute("checked", node.checked);
      } else if (node instanceof HTMLTextAreaElement) target.textContent = node.value;
      else if (node instanceof HTMLOptionElement) target.toggleAttribute("selected", node.selected);
    });
    copy.querySelectorAll("script,style,link,meta,noscript,iframe").forEach((node) => node.remove());
    const style = document.createElement("style");
    style.textContent = css();
    copy.querySelector("head")!.append(style);
    return new XMLSerializer().serializeToString(copy);
  }

  function draw(source: CanvasImageSource, w: number, h: number) {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = Math.round((800 * height) / width);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const scale = Math.max(canvas.width / w, canvas.height / h);
    context.drawImage(source, (canvas.width - w * scale) / 2, (canvas.height - h * scale) / 2, w * scale, h * scale);
    // One flat colour means nothing was drawn yet.
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let low = 255,
      high = 0;
    for (let i = 0; i < data.length; i += 4 * 7) {
      const light = (data[i] + data[i + 1] + data[i + 2]) / 3;
      low = Math.min(low, light);
      high = Math.max(high, light);
    }
    if (high - low < 12) throw new Error("blank");
    for (const quality of [0.82, 0.6, 0.35]) {
      let image = canvas.toDataURL("image/webp", quality);
      // Safari cannot write WebP and answers with a much larger PNG.
      if (!image.startsWith("data:image/webp")) image = canvas.toDataURL("image/jpeg", quality);
      if (image.length <= 120_000) return image;
    }
    throw new Error("size");
  }

  async function shoot() {
    try {
      const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
        `<foreignObject width="100%" height="100%">${copyPage()}</foreignObject></svg>`;
      const image = new Image();
      const loaded = ready(image);
      image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      return draw(await loaded, width, height);
    } catch {
      // Some browsers refuse to read a page drawn this way. The largest canvas is still readable.
      const [largest] = [...document.querySelectorAll("canvas")].sort(
        (a, b) => b.width * b.height - a.width * a.height,
      );
      return largest ? draw(largest, largest.width, largest.height) : null;
    }
  }

  addEventListener("load", () =>
    setTimeout(
      () =>
        shoot()
          .catch(() => null)
          .then((image) => parent.postMessage({ token, image }, "*")),
      settle,
    ),
  );
}

function takePicture(source: string) {
  return new Promise<string | null>((resolve) => {
    const token = crypto.randomUUID();
    const holder = document.createElement("div");
    // Browsers pause frames outside the window, so it waits unseen behind the page.
    holder.style.cssText = "position:fixed;inset:0;overflow:hidden;z-index:-1;opacity:0;pointer-events:none";
    holder.inert = true;
    holder.ariaHidden = "true";
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.referrerPolicy = "no-referrer";
    frame.allow =
      "camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'";
    frame.style.cssText = `width:${WIDTH}px;height:${HEIGHT}px;border:0`;
    const mark = '<meta name="referrer" content="no-referrer">';
    const script = `<script>(${camera})(${JSON.stringify(token)},${WIDTH},${HEIGHT},${SETTLE});document.currentScript.remove()</script>`;
    frame.srcdoc = preview(source).replace(mark, () => mark + script);
    function finish(image: string | null) {
      clearTimeout(timer);
      removeEventListener("message", receive);
      holder.remove();
      resolve(image);
    }
    function receive({ source: from, data }: MessageEvent) {
      if (from !== frame.contentWindow || data?.token !== token) return;
      finish(typeof data.image === "string" && coverImage.test(data.image) ? data.image : null);
    }
    const timer = setTimeout(() => finish(null), TIMEOUT);
    addEventListener("message", receive);
    holder.append(frame);
    document.body.append(holder);
  });
}

// Visualizations can be heavy, so only one runs in the background at a time.
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => Promise<T>) {
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
}
export const captureCover = (source: string) => inTurn(() => takePicture(source));

// A visualization that freezes the page must not do so on every visit to Labs.
// Leaving the page normally takes the attempt back; a frozen page cannot do that.
async function attempt(key: string, source: string) {
  let tries: number;
  try {
    tries = Number(localStorage.getItem(key));
    if (tries >= 2) return null;
    localStorage.setItem(key, String(tries + 1));
  } catch {
    return null;
  }
  const undo = () => localStorage.setItem(key, String(tries));
  addEventListener("pagehide", undo);
  const image = await takePicture(source);
  removeEventListener("pagehide", undo);
  if (image) localStorage.removeItem(key);
  return image;
}

const making = new Map<string, Promise<string | null>>();
async function make({ card, canvas, revision, source }: NonNullable<LabCover["canvas"]>) {
  const image = await inTurn(() => attempt(`summit-cover-${canvas}-${revision}`, source));
  if (!image) return null;
  // If saving fails, the picture is still good for this visit and is made again on the next one.
  await request("/api/labs", { op: "cover", card, canvas, revision, image, auto: true }).catch(() => {});
  return image;
}

/** The stored picture of a lab. With "auto" a missing one is made from the lab's first visualization. */
export async function loadCover(cards: string[], auto: boolean, signal: AbortSignal) {
  const query = new URLSearchParams(cards.map((id) => ["cover", id]));
  const response = await fetch("/api/labs?" + query, { cache: "no-store", signal });
  if (!response.ok) return null;
  const { image, canvas }: LabCover = await response.json();
  if (image || !canvas || !auto) return image ?? null;
  const running = making.get(canvas.canvas) ?? make(canvas).finally(() => making.delete(canvas.canvas));
  making.set(canvas.canvas, running);
  return running;
}
