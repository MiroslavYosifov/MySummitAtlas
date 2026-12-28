import type { CSSProperties } from "react";
import { memoryArt, octopusArt } from "@/shared/labs/tutorialArt";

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

export function LabThumbnail({ binary, topicId }: { binary: boolean; topicId?: string }) {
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
