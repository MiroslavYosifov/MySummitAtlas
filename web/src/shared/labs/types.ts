export const MODEL = "gpt-6.2-sol";
export const MAX_SOURCE = 72_000;
export const MAX_PROMPT = 3000;
export const LIMIT = 5_000_000;
export const MEMBER_LIMIT = 1_000_000;
export const MAX_VERSIONS = 10;
export const MAX_TURNS = 24;
export type Mode = "edit" | "ask";
export type Version = { n: number; time: number; label: string; source: string };
export type Turn = {
  model?: string;
  prompt: string;
  reply: string;
  time: number;
  cost: number;
  version?: number;
};
// Legacy canvases have no explicit selection; the last version stays active.
export type History = { versions: Version[]; turns: Turn[]; currentVersion?: number; nextVersion?: number };
export function activeVersion(h?: History | null) {
  return h?.versions.find((v) => v.n === h.currentVersion) ?? h?.versions.at(-1);
}
export function nextVersionNumber(h: History) {
  return Math.max(h.nextVersion || 1, (h.versions.at(-1)?.n || 0) + 1,
    ...h.turns.map((t) => (t.version || 0) + 1));
}
export type CanvasItem = { canvas: string; title: string; revision: number };
export type CanvasData = CanvasItem & History;
export type Usage = { month: string; spent: number; held: number; limit: number };
export type Access = "ready" | "no-key" | "unconfigured";
export type ModelCheck = "available" | "rejected" | "denied" | "missing" | "unreachable" | "limited";
export type LabState = {
  card: string;
  access: Access;
  usage: Usage | null;
  items: CanvasItem[];
  active: CanvasData | null;
};
export function money(cost: number, precision = 2) {
  return "$" + (cost / 1e6).toFixed(precision);
}
export function size(text: string) {
  return new TextEncoder().encode(text).length;
}
export function preview(source: string) {
  // Put the policy before every node supplied by a user or the model. This
  // is also rendered inside an opaque-origin, scripts-only sandbox.
  return (
    `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; img-src data: blob:; media-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;font:16px system-ui;color:#1b2140}*{box-sizing:border-box}</style>` +
    source
  );
}
