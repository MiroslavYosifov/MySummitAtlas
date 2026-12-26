"use client";
import { useId } from "react";
import type { Cover } from "@/shared/plan/model";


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
