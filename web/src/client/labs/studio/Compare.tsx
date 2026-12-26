"use client";
import { t as uiText } from "../../i18n";

import { diffLines } from "diff";
import { useState } from "react";
export default function Compare({ before, after }: { before: string; after: string }) {
  const [open, set] = useState(false);
  return (
    <details onToggle={(e) => set(e.currentTarget.open)}>
      <summary>{uiText("Сравни с текущата")}</summary>
      {open && (
        <pre className="u-diff">
          {(
            diffLines(before, after, { timeout: 150, maxEditLength: 1600 }) || [
              { removed: true, added: false, value: before },
              { removed: false, added: true, value: after },
            ]
          ).map((d, i) => (
            <span key={i} style={{ color: d.added ? "#89ebbc" : d.removed ? "#ffa9b1" : "#b3bddd" }}>
              {d.added ? "+ " : d.removed ? "− " : "  "}
              {d.value}
            </span>
          ))}
        </pre>
      )}
    </details>
  );
}
