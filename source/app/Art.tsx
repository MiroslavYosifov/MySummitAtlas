"use client";
import { useEffect, useRef, useState, useId } from "react";
import { Play, Pause } from "lucide-react";
import type { Cover } from "./model";

// Two surfaces sampled in depth. The pointer gently deflects nearby particles.
function drawField(
  canvas: HTMLCanvasElement,
  time: number,
  focus: { x: number; y: number; power: number },
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    scale = Math.min(window.devicePixelRatio || 1, 2);
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, w, h);
  canvas.classList.add("painted");
  let seed = 814;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const colors = ["#4877fd", "#225cfa", "#184bf3", "#283ded", "#5b59f9", "#736bf6", "#94a6ff"];
  const stride = Math.max(5, w / 182);
  const amplitude = Math.sin(time * 0.49) * 0.026;
  function wave(u: number, v: number) {
    return (
      0.606 +
      0.23 * Math.sin((u * 2.85 + 0.08) * Math.PI + 1.6 * v + amplitude * 4) -
      0.225 * Math.exp(-Math.pow((u - 0.66 - v * 0.115 + amplitude) / 0.145, 2)) +
      0.15 * Math.sin(10 * u - 1.6 + v * 1.4 + Math.cos(time * 0.33) * 0.24) +
      0.22 * v +
      0.12 * v * Math.cos(u * 8.15 + time * 0.25) +
      0.032 * Math.sin(16 * u - v + time * 0.6)
    );
  }
  const scatter = (n: number) => {
    for (let i = 0; i < n; i++) {
      const u = noise() * 1.08 - 0.04,
        v = noise() * 2 - 1;
      const x = u * w,
        y = (wave(u, v) + (noise() - 0.5) * 1.44) * h + Math.cos(time * 0.55 + i * 1.89) * 5;
      const light = noise();
      const r = 0.38 + Math.pow(noise(), 4) * 1.9;
      ctx.fillStyle = light < 0.22 ? "#ffffff" : light < 0.65 ? "#547eff" : "#5258f1";
      ctx.globalAlpha = 0.12 + noise() * 0.58;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  scatter(Math.round(w * 1.5));
  for (let j = 0; j <= 42; j++) {
    const v = j / 21 - 1;
    const c = Math.min(colors.length - 1, Math.floor(Math.abs(v) * 6.9));
    const gradient = ctx.createLinearGradient(0, 0, w, h * 0.4);
    gradient.addColorStop(0, "#68bdff");
    gradient.addColorStop(0.34, "#4993fb");
    gradient.addColorStop(0.59, colors[Math.max(0, c - 1)]);
    gradient.addColorStop(0.87, c < 4 ? "#5740ef" : "#8b7ef2");
    gradient.addColorStop(1, "#426afc");
    const row: number[][] = [];
    for (let i = -6; i < w / stride + 7; i++) {
      const u = ((i + v * 2.6 + Math.sin(v * 1.2 + time * 0.54) * 0.6) * stride) / w;
      let x = u * w;
      let y = wave(u, v) * h;
      const dx = x - focus.x,
        dy = y - focus.y;
      if (focus.power > 0.001) {
        const d = Math.exp(-(dx * dx + dy * dy) / 3200) * focus.power;
        x += dx * d;
        y += dy * d;
      }
      const jitter = Math.pow(Math.abs(v), 5) * 2.5;
      row.push([x + (noise() - 0.5) * jitter, y + (noise() - 0.5) * jitter]);
    }
    if (j % 3 === 0) {
      ctx.beginPath();
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = gradient;
      ctx.globalAlpha = 0.22 - 0.12 * Math.abs(v);
      row.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.stroke();
    }
    ctx.fillStyle = gradient;
    ctx.globalAlpha = 0.93 - 0.64 * Math.pow(Math.abs(v), 1.6);
    ctx.beginPath();
    row.forEach(([x, y], i) => {
      const r =
        (0.62 + (0.77 * (v + 1)) / 2 + noise() * 0.51) *
        (0.92 + 0.17 * Math.cos(i * 0.081 + time * 0.7 + v * 1.4));
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    });
    ctx.fill();
  }
  for (let j = 0; j < 20; j++) {
    ctx.strokeStyle = j % 4 === 0 ? "#ffffff" : "#7192ff";
    ctx.globalAlpha = 0.4 - (j % 4) * 0.06;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const u = i / 120,
        v = (j / 20 - 0.5) * 2;
      ctx.lineTo(
        u * w,
        (0.63 +
          v * 0.21 +
          0.272 * Math.sin(8.65 * u - 0.2 - v * 1.82 + time * 0.29) +
          0.12 * Math.cos(12 * u + v - 0.6)) *
          h,
      );
    }
    ctx.stroke();
  }
  scatter(Math.round(w * 0.94));
  ctx.globalAlpha = 1;
}
export function ParticleField() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [moving, setMoving] = useState(false);
  const clock = useRef(0);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setMoving(!motion.matches && localStorage.getItem("simplan-motion") !== "off");
    const change = () => setMoving(!motion.matches);
    motion.addEventListener("change", change);
    return () => motion.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    const canvas = ref.current!;
    const focus = { x: 0, y: 0, power: 0 };
    let frame = 0,
      previous = 0,
      inside = false,
      visible = true;
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    visibility.observe(canvas);
    const draw = () => drawField(canvas, clock.current, focus);
    const resize = new ResizeObserver(draw);
    resize.observe(canvas);
    function animate(now: number) {
      if (visible && now - previous > 55 && document.visibilityState === "visible") {
        focus.power += (Number(inside) * 0.72 - focus.power) * 0.23;
        clock.current += Math.min(0.1, (now - previous) / 1000);
        previous = now;
        draw();
      }
      frame = requestAnimationFrame(animate);
    }
    const enter = (e: PointerEvent) => {
      focus.x = e.offsetX;
      focus.y = e.offsetY;
      inside = true;
    };
    const leave = () => {
      inside = false;
    };
    if (moving) {
      frame = requestAnimationFrame(animate);
      canvas.addEventListener("pointermove", enter);
      canvas.addEventListener("pointerleave", leave);
    } else draw();
    return () => {
      visibility.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointermove", enter);
      canvas.removeEventListener("pointerleave", leave);
    };
  }, [moving]);
  return (
    <>
      <canvas aria-hidden ref={ref} className="particles" />
      <button
        className="motion"
        onClick={() => {
          localStorage.setItem("simplan-motion", moving ? "off" : "on");
          setMoving(!moving);
        }}
        title={moving ? "Pause particles" : "Play particles"}
        aria-label={moving ? "Pause particles" : "Play particles"}
      >
        {moving ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
      </button>
    </>
  );
}

export function Diagram({ cover }: { cover: Cover }) {
  const uid = useId().replace(/:/g, "");
  if (cover === "None") return null;
  const branch = cover === "Replay branch",
    scene = cover === "Scene canvas";
  return (
    <div className={"diagram " + (branch ? "branch" : scene ? "scene" : "other")} aria-hidden>
      <svg viewBox="0 0 270 94" preserveAspectRatio="xMidYMid meet" width="100%" height="100%">
        <defs>
          <linearGradient id={uid + "a"} x2=".95" y2="1">
            <stop stopColor="#92bbff" />
            <stop offset="1" stopColor="#3874f8" />
          </linearGradient>
          <linearGradient id={uid + "b"} x2="1" y2=".8">
            <stop stopColor="#c0acff" />
            <stop offset="1" stopColor="#8961f7" />
          </linearGradient>
          <linearGradient id={uid + "c"} x2="1" y2="1">
            <stop stopColor="#68dfde" />
            <stop offset="1" stopColor="#1caaa7" />
          </linearGradient>
        </defs>
        {scene ? (
          <g>
            <circle
              cx="58"
              cy="51"
              r="20"
              fill={"url(#" + uid + "a)"}
              stroke="#437cf4"
              strokeWidth="1.3"
            />
            <path d="M124 23H160V59H124z" fill={"url(#" + uid + "b)"} stroke="#835bf0" />
            <path d="M119 18H165V64H119z" fill="none" stroke="#6756ee" strokeWidth="1.3" />
            {[119, 165].map((x) =>
              [18, 64].map((y) => (
                <rect
                  key={x + y}
                  x={x - 2.7}
                  y={y - 2.7}
                  width="5.4"
                  height="5.4"
                  rx=".8"
                  fill="#fff"
                  stroke="#6551dc"
                  strokeWidth="1.25"
                />
              )),
            )}
            <path
              d="M217 33 239 70H195z"
              fill={"url(#" + uid + "c)"}
              stroke="#18aaa6"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="m151 53 6.8 21.3 4-7.3 7.4 8 3.6-3.4-7.7-7.9 8.1-3.3z"
              fill="#152343"
              stroke="white"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </g>
        ) : branch ? (
          <g>
            <g fill="none" strokeLinecap="round" strokeWidth="2.55">
              <path d="M-5 60H270" stroke="#d1c7f7" strokeDasharray="3 5" />
              <path d="M-5 60H177" stroke="#8970ed" />
              <path d="M88 60C134 60 112 26 157 26H241" stroke="#437bfa" />
              <path d="M241 26H275" stroke="#81a3fa" strokeDasharray="3 5" />
              <path d="M87 7V89" stroke="#9272ee" strokeWidth="1.4" strokeDasharray="3 4" />
            </g>
            {[22, 54, 87, 144, 177, 209, 241].map((x, i) => (
              <circle
                key={x}
                cx={x}
                cy="60"
                r={i === 2 ? 6.6 : 4.7}
                fill={i === 2 ? "#8a60fc" : "white"}
                stroke={i > 4 ? "#c3b4ec" : "#8b67f2"}
                strokeWidth={2.25}
              />
            ))}
            <circle cx="87" cy="60" r="13" fill="#8969f4" opacity=".18" />
            {[151, 181, 211, 241].map((x) => (
              <circle
                key={x}
                cx={x}
                cy="26"
                r={x === 241 ? 5.8 : 4.6}
                fill={x === 241 ? "#497efa" : "#fff"}
                stroke="#4176fa"
                strokeWidth="2.25"
              />
            ))}
            <circle cx="241" cy="26" r="12" fill="#4a8afc" opacity=".16" />
            <path d="M82 7H92L87 14z" fill="#8867f3" />
          </g>
        ) : cover === "Entity network" ? (
          <g>
            {[
              [40, 47],
              [96, 23],
              [96, 71],
              [174, 19],
              [174, 74],
              [230, 47],
            ].map(([x, y], i) => (
              <g key={i}>
                <path
                  d={"M136 47L" + x + " " + y}
                  stroke="#9eace4"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                <circle
                  cx={x}
                  cy={y}
                  r={i % 3 === 0 ? 10 : 7}
                  fill={"url(#" + uid + (i % 3 === 0 ? "a" : i % 3 === 1 ? "b" : "c") + ")"}
                />
              </g>
            ))}
            <circle cx="136" cy="47" r="24" fill="#dbe5ff" stroke="#809cfc" />
            <circle cx="136" cy="47" r="15" fill={"url(#" + uid + "a)"} />
          </g>
        ) : (
          <g>
            {Array.from({ length: 58 }, (_, i) => {
              const h = Math.round(7 + (Math.sin(i * 0.47) + 1) * 17 + 17 * Math.abs(Math.sin(i * 0.26)));
              return (
                <rect
                  x={4.5 * i + 5}
                  key={i}
                  width="2.45"
                  rx="1.2"
                  y={47 - h / 2}
                  height={h}
                  fill={i > 30 ? "#9782f5" : "#598bf6"}
                />
              );
            })}
          </g>
        )}
      </svg>
    </div>
  );
}
