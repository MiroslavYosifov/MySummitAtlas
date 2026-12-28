"use client";

import { useEffect, useRef } from "react";
import { openSkyScene } from "./openSky";
import { summitScene } from "./summit";
import type { Scene } from "./textures";

const scenes = { summit: summitScene, sky: openSkyScene };

/** An animated background for its parent card. It moves only while the pointer is on the card. */
export function SkyScene({ kind }: { kind: keyof typeof scenes }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const host = canvas.parentElement!;
    const shell = host.closest(".summit")!;
    const brush = canvas.getContext("2d");
    if (!brush) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let scene: Scene | undefined,
      painted = "",
      frame = 0,
      last = 0;
    function run(now: number) {
      frame = 0;
      if (!scene) return;
      const active = scene.step(last ? Math.min(0.033, (now - last) / 1000) : 0.016);
      last = now;
      scene.draw();
      if (active) frame = requestAnimationFrame(run);
      else last = 0;
    }
    function play() {
      if (!scene) return;
      if (reduced.matches) {
        scene.settle();
        scene.draw();
      } else if (!frame) frame = requestAnimationFrame(run);
    }
    function build() {
      const width = canvas.clientWidth,
        height = canvas.clientHeight;
      if (!width || !height) return;
      // A card may use the opposite colour scheme to stand out from the page.
      const dark = getComputedStyle(canvas).colorScheme === "dark";
      const text = host.querySelector<HTMLElement>("[data-quiet]");
      const quiet: [number, number] = text
        ? [text.offsetLeft + text.offsetWidth + 8, text.offsetTop + text.offsetHeight + 8]
        : [0, 0];
      const scale = Math.min(2, window.devicePixelRatio || 1);
      const next = [width, height, dark, scale, ...quiet].join();
      if (next === painted) return;
      painted = next;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      brush!.setTransform(scale, 0, 0, scale, 0, 0);
      scene = scenes[kind]({ brush: brush!, width, height, dark, quiet });
      scene.draw();
    }
    function move(event: PointerEvent) {
      const bounds = canvas.getBoundingClientRect();
      scene?.move(event.clientX - bounds.left, event.clientY - bounds.top);
      play();
    }
    function leave() {
      scene?.leave();
      play();
    }
    const size = new ResizeObserver(build);
    const theme = new MutationObserver(build);
    size.observe(canvas);
    // The text can change size once its font has loaded.
    const text = host.querySelector("[data-quiet]");
    if (text) size.observe(text);
    theme.observe(shell, { attributes: true, attributeFilter: ["data-theme"] });
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerdown", move);
    host.addEventListener("pointerleave", leave);
    host.addEventListener("pointercancel", leave);
    build();
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      theme.disconnect();
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerdown", move);
      host.removeEventListener("pointerleave", leave);
      host.removeEventListener("pointercancel", leave);
    };
  }, [kind]);
  return <canvas className="sky-scene" ref={ref} aria-hidden="true" />;
}
