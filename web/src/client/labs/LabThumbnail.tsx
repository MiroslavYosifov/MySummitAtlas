"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { memoryArt, octopusArt } from "@/shared/labs/tutorialArt";
import { loadCover } from "./cover";

const image = (art: string) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(art)}")`;

// The light theme shows the octopus alone, without the deep sea painted behind it.
const octopusDaylight = octopusArt.replace(
  /<rect width="360" height="218"[\s\S]*?<g fill="#93cec7"[\s\S]*?<\/g>/,
  '<ellipse cx="180" cy="176" rx="150" ry="30" fill="url(#shadow)" opacity=".2"/>',
);
const octopusCover = {
  "--cover-dark": image(octopusArt),
  "--cover-light": image(octopusDaylight),
} as CSSProperties;
const memoryCover = { "--cover": image(memoryArt), backgroundColor: "#1e2146" } as CSSProperties;

/** The picture that belongs to this lab, if it has one. */
export function labCover(topicId?: string) {
  if (topicId === "topic-summit-octopus-anatomy" || topicId === "topic-summit-octopus") return octopusCover;
  return topicId === "topic-summit-memory" ? memoryCover : null;
}

export function LabThumbnail({ cards, ...art }: { binary: boolean; topicId?: string; cards: string[] }) {
  const place = useRef<HTMLSpanElement>(null);
  const [image, show] = useState("");
  const ids = cards.join();
  // A lab with its own artwork changes only when the user chooses a picture.
  const auto = !labCover(art.topicId);
  useEffect(() => {
    if (!ids) return;
    const abort = new AbortController();
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        // Without a picture the card keeps its drawing.
        loadCover(ids.split(","), auto, abort.signal).then(
          (found) => !abort.signal.aborted && found && show(found),
          () => {},
        );
      },
      { rootMargin: "200px" },
    );
    seen.observe(place.current!);
    return () => {
      seen.disconnect();
      abort.abort();
    };
  }, [ids, auto]);
  return (
    <span ref={place} className="lab-picture" aria-hidden="true">
      <LabDrawing {...art} />
      {image && <img src={image} alt="" />}
    </span>
  );
}

function LabDrawing({ binary, topicId }: { binary: boolean; topicId?: string }) {
  const cover = labCover(topicId);
  if (cover)
    return (
      <span
        aria-hidden="true"
        className={"lab-cover tutorial-cover" + (cover === octopusCover ? " octopus-cover" : "")}
        style={cover}
      />
    );
  return (
    <svg
      aria-hidden="true"
      className="lab-cover"
      viewBox="0 0 360 146"
      preserveAspectRatio="xMidYMid slice"
      style={{ background: binary ? "#142940" : "var(--faint)" }}
    >
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <path
          key={n}
          transform={"translate(180 75) scale(" + n + ")"}
          d="M-31 6 C-34 -8 -13 -24 0 -21 S35 -6 33 7 S14 20 -3 19 S-28 18 -31 6Z"
          fill="none"
          stroke={binary ? "#33526d" : "var(--accent)"}
          opacity={binary ? 1 : 0.32}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {binary &&
        [1, 0, 1].map((bit, i) => (
          <g key={i} transform={"translate(" + (94 + 59 * i) + " 40)"}>
            <rect width="54" height="66" rx="13" fill={bit ? "#ff9855" : "#102339"} stroke="#38506a" />
            <text
              x="27"
              y="44"
              textAnchor="middle"
              fill={bit ? "#12253a" : "white"}
              fontSize="30"
              fontWeight="700"
            >
              {bit}
            </text>
          </g>
        ))}
    </svg>
  );
}
