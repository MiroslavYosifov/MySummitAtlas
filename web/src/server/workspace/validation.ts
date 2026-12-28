import { languages } from "@/shared/languages";
import { lessonTree } from "@/shared/workspace/lessonTree";
import { schema } from "../plan/schema";
import { plannerPath } from "@/shared/routes";
import { resourceKinds, reviewStates, difficulties, repeats, bookCovers, questionTypes, exerciseModes, questionTextSize, questionLimit, questionTextLimit, kinds, widgetTypes, statuses, parent } from "@/shared/workspace/catalog";
import { z } from "zod";
import { levels, stages } from "@/shared/plan/model";
import { homeBlocks, normalizeHomeBlocks, librarySizes, canonicalEntry, symbols, tones, badges, normalizeLink, simAppID, simID } from "@/shared/workspace/model";
const key = z.string().regex(/^[a-z][a-z0-9-]{0,80}$/);
const name = z.string().trim().min(1).max(120);
const tone = z.enum(tones);
const date = z.union([z.literal(""), z.string().date()]);
const details = z.string().max(8000);
const url = z
  .string()
  .max(2500)
  .refine((v) => normalizeLink(v) === v);
const app = z.object({
  kind: z.literal("app"),
  glyph: z.string().trim().max(8).optional(),
  id: key,
  name,
  url: z.string().max(2500),
  icon: z.enum(badges),
  star: z.boolean(),
  tone,
  group: z.string().trim().min(1).max(48),
});
const fields = schema.shape.plan.shape;
const taskFields = fields.tasks.element.shape;
const project = z.object({
  planning: z
    .object({
      milestones: fields.milestones,
      decisions: fields.decisions,
      nextMilestone: fields.nextMilestone,
      nextDecision: fields.nextDecision,
    })
    .optional(),
  kind: z.literal("project"),
  createdAt: z.number().int().positive().max(8640000000000000).optional(),
  requires: key.optional(),
  group: key.optional(),
  id: key,
  name,
  url,
  date,
  tone,
  pin: z.boolean(),
  details,
  archived: z.boolean(),
  todos: z
    .array(
      z.object({
        id: key,
        title: z.string().trim().min(1).max(160),
        milestone: taskFields.milestone.optional(),
        decision: taskFields.decision.optional(),
        notes: taskFields.notes.optional(),
        cover: taskFields.cover.optional(),
        steps: taskFields.steps.optional(),
        area: taskFields.area.optional(),
        summary: z.string().max(1200),
        date,
        priority: z.enum(levels),
        lessonRef: z
          .string()
          .regex(/^[a-z0-9-]+:[a-z0-9-]+$/)
          .max(170)
          .optional(),
        repeat: z.enum(["daily", "weekly", "monthly"]).optional(),
        depends: z
          .string()
          .regex(/^[a-z0-9-]{1,81}$/)
          .optional(),
        status: z.enum(stages),
      }),
    )
    .max(1500),
});
const course = z.object({
  kind: z.literal("course"),
  createdAt: z.number().int().positive().max(8640000000000000).optional(),
  group: key.optional(),
  id: key,
  name,
  url,
  tone,
  pin: z.boolean(),
  details,
  symbol: z.enum(symbols),
  lessons: z
    .array(
      z.object({
        id: key,
        parentId: key.optional(),
        name: z.string().trim().min(1).max(250),
        done: z.boolean(),
        description: details.optional(),
        priority: z.enum(levels).optional(),
        links: z.array(key).max(250).optional(),
        hiddenLinks: z.array(key).max(250).optional(),
        module: z.string().max(60).optional(),
        prereq: key.optional(),
        progress: z.array(z.boolean()).length(3).optional(),
        question: z.string().max(350).optional(),
        answer: z.string().max(700).optional(),
        next: z.number().int().nonnegative().max(8640000000000000).optional(),
        level: z.number().int().min(0).max(6).optional(),
        history: z
          .array(
            z.object({
              time: z.number().int().nonnegative().max(8640000000000000),
              result: z.string().max(140),
            }),
          )
          .max(25)
          .optional(),
      }),
    )
    .max(500)
    .transform((items, ctx) => {
      const tree = lessonTree(items);
      if (!tree.valid) {
        ctx.addIssue({ code: "custom", message: "Invalid topic hierarchy" });
        return z.NEVER;
      }
      return tree.ordered;
    }),
});
const ref = z.string().regex(/^[a-z][a-z0-9:-]{0,179}$/);
const refs = z
  .array(ref)
  .max(2500)
  .refine((a) => a.length === new Set(a).size);
const steps = z
  .array(
    z.object({
      id: key,
      name: z.string().trim().min(1).max(250),
      done: z.boolean(),
    }),
  )
  .max(200)
  .refine((a) => new Set(a.map((x) => x.id)).size === a.length);
const category = z.object({
  parent: key.optional(),
  kind: z.literal("category"),
  id: key,
  name: name.max(48),
  tone,
});
const graph = z.object({
  kind: z.literal("graph"),
  id: z.literal("graph-links"),
  detached: z.array(z.tuple([ref, ref])).max(5000).optional(),
  pairs: z
    .array(z.tuple([ref, ref]))
    .max(5000)
    .refine(
      (a) =>
        a.every(([x, y]) => x !== y) &&
        new Set(a.map((p) => [...p].sort().join("/"))).size === a.length,
    ),
});
const labId = key.regex(/^lab-[a-z0-9][a-z0-9-]*$/);
const topicId = key.regex(/^topic-[a-z0-9][a-z0-9-]*$/);
const baseNode = {
  name,
  details: z.string().max(800),
  created: z.number().int().safe().nonnegative(),
};
const lab = z.object({ ...baseNode, kind: z.literal("lab"), id: labId });
const topic = z.object({
  ...baseNode,
  kind: z.literal("topic"),
  pin: z.boolean().optional(),
  theory: z.string().max(32000).optional(),
  id: topicId,
  labId,
  lessonRef: z
    .string()
    .regex(/^[a-z0-9-]+:[a-z0-9-]+$/)
    .max(170)
    .optional(),
});
const questionOptions = z.object({
  format: z.enum(questionTypes).optional(),
  options: z.array(z.string().max(500)).max(12).optional(),
  hint: z.string().max(2000).optional(),
  explanation: z.string().max(2000).optional(),
  tolerance: z.number().nonnegative().finite().optional(),
  unit: z.string().max(50).optional(),
});
const oneOf = <K extends string>(options: Record<K, string>) => z.enum(Object.keys(options) as [K, ...K[]]);
const card = z.object({
  page: z.number().int().nonnegative().max(100000).optional(),
  resourceKind: oneOf(resourceKinds).optional(),
  review: oneOf(reviewStates).optional(),
  difficulty: oneOf(difficulties).optional(),
  repeat: oneOf(repeats).optional(),
  firstQuestion: questionOptions.optional(),
  exerciseMode: z.enum(exerciseModes).optional(),
  shuffle: z.boolean().optional(),
  results: z.array(z.enum(["correct","wrong","answered"]).nullable()).max(questionLimit).optional(),
  projectId: key.regex(/^project-[a-z0-9][a-z0-9-]*$/).optional(),
  topicId: topicId.optional(),
  moreQuestions: z
    .array(
      questionOptions.extend({
        question: z
          .string()
          .max(32000)
          .refine((v) => !!v.trim()),
        answer: z.string().max(32000),
      }),
    )
    .max(questionLimit - 1)
    .optional(),
  kind: z.literal("card"),
  cover: z.enum(bookCovers).optional(),
  createdAt: z.number().int().positive().max(8640000000000000).optional(),
  tags: z.array(z.string().max(40)).max(16).optional(),
  lessonRef: z
    .string()
    .regex(/^[a-z0-9-]+:[a-z0-9-]+$/)
    .max(170)
    .optional(),
  requires: key.optional(),
  id: key,
  name,
  tone,
  group: z.union([key, z.literal("")]),
  type: z.enum(kinds),
  date,
  url,
  details: z.string().max(32000),
  extra: z.string().max(32000),
  steps,
  pin: z.boolean(),
  status: z.number().int().nonnegative(),
});
const widget = z.object({
  id: key,
  name,
  tone,
  wide: z.boolean(),
  height: z.number().int().min(120).max(900).optional(),
  type: z.enum(widgetTypes),
  source: z.string().max(90),
  filter: z.string().max(40),
  details,
  ids: refs,
  steps,
  date,
  value: z.number().int().min(0).max(10000000),
  target: z.number().int().min(1).max(10000000),
});
const board = z.object({
  kind: z.literal("board"),
  id: key,
  name,
  tone,
  pin: z.boolean(),
  widgets: z
    .array(widget)
    .max(60)
    .refine((a) => new Set(a.map((w) => w.id)).size === a.length),
});
const profile = z.object({
  kind: z.literal("profile"),
  id: z.literal("profile"),
  homeLayout: z.array(z.union([z.enum(homeBlocks), z.literal("saved"), z.literal("recent"), z.literal("progress")])).max(homeBlocks.length + 3)
    .refine(a => new Set(a).size === a.length).transform(normalizeHomeBlocks).optional(),
  focus: z.array(ref).max(3).refine(a => new Set(a).size === a.length).optional(),
  projectTabs: z.record(key, z.object({ decisions:z.boolean(), documentation:z.boolean() })).optional(),
  name: z.string().trim().max(40),
  simPin: z.boolean(),
  external: z.boolean(),
  theme: z.enum(["light", "dark", "auto"]).optional(),
  language: z.enum(languages).optional(),
  compact: z.boolean().optional(),
  quickNote: z.boolean().optional(),
  hideHero: z.boolean().optional(),
  hideLabs: z.boolean().optional(),
  librarySize: z.enum(librarySizes).optional(),
  accent: tone.optional(),
  start: z.union([key, z.literal("")]).optional(),
  order: z
    .object({
      apps: refs,
      pins: refs,
      courses: refs,
      spaces: refs,
      cards: refs,
      boards: refs,
      categories: refs,
      projects: refs,
    })
    .partial()
    .optional(),
});
const entry = z.discriminatedUnion("kind", [
  profile,
  app,
  project,
  course,
  category,
  graph,
  lab,
  topic,
  card,
  board,
]);
export const removeLabSchema = z.object({
  op: z.literal("removeLab"),
  key: key.refine((k) => /^(lab|topic)-/.test(k)),
  expected: z.record(key, z.number().int().nonnegative().safe()),
});
export const requestSchema = z
  .object({
    version: z.number().int().nonnegative(),
    key,
    entry: entry.transform(canonicalEntry).nullable(),
  })
  .refine(({ key: k, entry: e }) => {
    if (k === simID) return false;
    if (!e) return k !== simAppID && /^(app|course|project|category|card|board|lab|topic)-/.test(k);
    if (e.id !== k || (e.kind !== "profile" && !k.startsWith(e.kind + "-"))) return false;
    if (e.kind === "app")
      return k === simAppID
        ? e.url === plannerPath && e.icon === "sim"
        : !!e.url && normalizeLink(e.url) === e.url && e.icon !== "sim";
    if (e.kind === "card")
      return (
        (e.type === "exercise" || !(e.firstQuestion || e.exerciseMode || e.shuffle !== undefined || e.results)) &&
        (!e.results || e.results.length === 1 + (e.moreQuestions?.length ?? 0)) &&
        (!e.moreQuestions ||
          (e.type === "exercise" &&
            (!e.moreQuestions.length || !!e.details.trim()) &&
            questionTextSize(e.moreQuestions) <=
              questionTextLimit)) &&
        (!e.topicId || e.type === "exercise" || parent(e.type) === "labs") &&
        (!e.projectId || parent(e.type) === "engineering") &&
        e.status < (statuses[e.type]?.length ?? 1)
      );
    if (e.kind === "course") return new Set(e.lessons.map((x) => x.id)).size === e.lessons.length;
    if (e.kind === "project") {
      const ms = e.planning?.milestones || [],
        ds = e.planning?.decisions || [];
      const m = new Set(ms.map((x) => x.id)),
        d = new Set(ds.map((x) => x.id));
      return (
        new Set(e.todos.map((x) => x.id)).size === e.todos.length &&
        m.size === ms.length &&
        d.size === ds.length &&
        (!e.planning ||
          (ms.every((x) => x.id < e.planning!.nextMilestone) &&
            ds.every((x) => x.id < e.planning!.nextDecision))) &&
        e.todos.every(
          (t) => (!t.milestone || m.has(t.milestone)) && (!t.decision || d.has(t.decision)),
        )
      );
    }
    return true;
  });
