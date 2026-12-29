import { MAX_VERSIONS, activeVersion, nextVersionNumber, type History } from "@/shared/labs/types";

/** The code currently shown in the canvas. */
export const lastSource = (h: History) => activeVersion(h)?.source || "";
export function append(h: History, source: string, label: string): number | undefined {
  if (!source.trim() || source === lastSource(h)) return;
  const n = nextVersionNumber(h);
  h.currentVersion = n;
  h.nextVersion = n + 1;
  h.versions = [...h.versions, { n, time: Date.now(), label: label.slice(0, 100), source }].slice(
    -MAX_VERSIONS,
  );
  return n;
}
