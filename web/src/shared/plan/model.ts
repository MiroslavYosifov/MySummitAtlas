import type { Lab, Plan, Task } from "../records/plan";

// The types come from the schemas in records/, so a field is described once.
export type { Lab, Plan, Task };
export type { Decision, Milestone, Step } from "../records/plan";
export const stages = ["Backlog", "To do", "In progress", "Done"] as const;
export type Stage = (typeof stages)[number];
export const levels = ["High", "Medium", "Low"] as const;
export type Level = (typeof levels)[number];
export const areas = [
  "Editor",
  "Engine",
  "Backend",
  "Recording",
  "Replay",
  "Analytics",
  "Planning",
  "Testing",
] as const;
export type Area = (typeof areas)[number];
export const covers = [
  "None",
  "Scene canvas",
  "Replay branch",
  "Entity network",
  "Signal trace",
] as const;
export type Cover = (typeof covers)[number];
export const states = ["Open", "Proposed", "Accepted"] as const;
export type DecisionState = (typeof states)[number];
export const initialLab: Lab = {
  entities: 10000,
  hz: 60,
  bits: 12,
  minutes: 60,
  interval: 5,
  extra: 16,
  events: 10,
  bytes: 32,
  bitrate: 3,
};
export function emptyPlan():Plan {
  return {name:"Project",summary:"",tasks:[],decisions:[],milestones:[],nextTask:1,nextMilestone:1,nextDecision:1,lab:{...initialLab}};
}
export type Snapshot = { plan: Plan; revision: number };
export function code(n: number) {
  return "SIM-" + String(n).padStart(3, "0");
}
export function emptyTask(id: number, status: Stage, milestone: number): Task {
  return {
    id,
    status,
    milestone,
    title: "",
    summary: "",
    notes: "",
    area: "Editor",
    priority: "Medium",
    steps: [],
    date: "",
    decision: 0,
    cover: "None",
  };
}
export function estimate(l: Lab) {
  const seconds = l.minutes * 60;
  const frames = l.hz * seconds;
  const frameBytes = Math.ceil((l.entities * 2 * l.bits) / 8);
  const position = frameBytes * frames;
  const samples = Math.ceil(seconds / l.interval);
  const checkpoint = samples * (frameBytes + l.entities * l.extra);
  const log = l.events * l.bytes * seconds;
  const video = (l.bitrate * 1e6 * seconds) / 8;
  return {
    seconds,
    frames,
    frameBytes,
    position,
    samples,
    checkpoint,
    log,
    video,
    hybrid: checkpoint + log + video,
  };
}
export function bytesLabel(n: number) {
  const group = Math.min(5, Math.max(0, Math.floor(Math.log10(Math.max(n, 1)) / 3)));
  return (
    (n / 1000 ** group).toLocaleString("en-US", { maximumFractionDigits: 2 }) +
    " " +
    ["B", "KB", "MB", "GB", "TB", "PB"][group]
  );
}
