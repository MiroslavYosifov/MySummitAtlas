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
export type Step = { text: string; done: boolean };
export type Task = {
  lessonRef?: string;
  repeat?: "daily" | "weekly" | "monthly";
  depends?: string;
  id: number;
  title: string;
  summary: string;
  notes: string;
  area: Area;
  status: Stage;
  priority: Level;
  milestone: number;
  date: string;
  steps: Step[];
  cover: Cover;
  decision: number;
};
export type Milestone = { id: number; title: string; summary: string; date: string };
export type Decision = {
  id: number;
  title: string;
  state: DecisionState;
  summary: string;
  rationale: string;
};
export const initialLab = {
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
export type Lab = typeof initialLab;
export type Plan = {
  name: string;
  summary: string;
  tasks: Task[];
  milestones: Milestone[];
  decisions: Decision[];
  lab: Lab;
  nextTask: number;
  nextMilestone: number;
  nextDecision: number;
};
export type Snapshot = { plan: Plan; revision: number };
export function code(n: number) {
  return "SIM-" + String(n).padStart(3, "0");
}
export function day(date: string) {
  return date
    ? new Date(date + "T12:00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "No date";
}
export function completion(tasks: Task[]) {
  const count = tasks.filter((t) => t.status === "Done").length;
  return {
    count,
    total: tasks.length,
    pct: tasks.length ? Math.round((count * 100) / tasks.length) : 0,
  };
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
export function moveTask(tasks: Task[], id: number, status: Stage, before?: number) {
  const selected = tasks.find((t) => t.id === id);
  if (!selected || before === id) return tasks;
  const list = tasks.filter((t) => t.id !== id);
  const target = list.findIndex((t) => t.id === before && t.status === status);
  list.splice(target < 0 ? list.length : target, 0, { ...selected, status });
  return list;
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
export function asMarkdown(p: Plan) {
  const parts = [
    "# " + p.name,
    p.summary,
    "## Milestones",
    ...p.milestones.map((m, i) =>
      [String(i + 1) + ". **" + m.title + "**" + (m.date ? " · " + m.date : ""), m.summary].join(
        "  \n",
      ),
    ),
  ];
  for (const s of stages) {
    parts.push("## " + s);
    for (const t of p.tasks.filter((t) => t.status === s)) {
      parts.push(
        [
          "### " + code(t.id) + " · " + t.title,
          [
            t.area,
            t.priority + " priority",
            p.milestones.find((m) => m.id === t.milestone)?.title,
            t.date,
          ]
            .filter(Boolean)
            .join(" · "),
          t.summary,
          t.notes,
          t.decision ? "Decision · " + p.decisions.find((d) => d.id === t.decision)?.title : "",
          t.steps.map((step) => "- [" + (step.done ? "x" : " ") + "] " + step.text).join("\n"),
        ]
          .filter(Boolean)
          .join("\n\n"),
      );
    }
  }
  parts.push(
    "## Decisions",
    ...p.decisions.map((d) =>
      ["### " + d.title + " (" + d.state + ")", d.summary, d.rationale].join("\n\n"),
    ),
  );
  const stats = estimate(p.lab);
  parts.push(
    "## Recording estimate",
    Object.entries(p.lab)
      .map(([k, v]) => k + " = " + v)
      .join(", "),
    "Positions only · " + bytesLabel(stats.position),
    "Checkpoints, events and video · " + bytesLabel(stats.hybrid),
  );
  return parts.join("\n\n");
}
