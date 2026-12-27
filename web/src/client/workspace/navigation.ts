import { keyFor, studyPath } from "../learning/lessons";
import {
  Tags,
  LayoutDashboard,
  AppWindow,
  GraduationCap,
  FolderKanban,
  GitFork,
  ListChecks,
} from "lucide-react";
import type { Context } from "./context";
import { type Kind, card, type Extra, parent, taskId } from "@/shared/workspace/catalog";
import { idFor, type Project, type Course, type AppLink, simID, type Tone } from "@/shared/workspace/model";
import { projectRecordOwner, projectRecordPath } from "../projects/recordLinks";
import { labTargets, recordLabel } from "../labs/linkTargets";
import { studioPath, topicPath } from "../labs/paths";
import { cardIcons } from "../ui/icons";
import { t as uiText } from "../i18n";
import { collectDecisions } from "../projects/planning";

export function add(ctx: Context, k: Kind | "board" | "category") {
  const id = idFor(k === "board" || k === "category" ? k : "card");
  ctx.open({
    type: "record",
    entry:
      k === "category"
        ? { id, kind: k, name: "", tone: "blue" }
        : k === "board"
          ? { id, kind: k, name: "", tone: "violet", widgets: [], pin: false }
          : card(id, k),
  });
}

export function visit(
  ctx: Context,
  x: Extra | Project | Course | AppLink | import("@/shared/labs/labTree").LabNode,
) {
  if (x.kind === "lab" || x.kind === "topic") {
    ctx.go("labs", x.kind === "topic" ? topicPath(x.id, "overview") : x.id);
    return;
  }
  if (x.kind === "app") {
    ctx.open(null);
    if (x.id !== "app-sim" && ctx.prefs.external) window.open(x.url, "_blank", "noopener,noreferrer");
    else window.location.assign(x.url);
    return;
  }
  if (x.kind === "card" && (x.type === "decision" || x.type === "doc")) {
    const p = projectRecordOwner(x, ctx.projects, ctx.graph);
    ctx.go("engineering", p ? projectRecordPath(p.id, x.type, x.id) : "");
    return;
  }
  ctx.go(
    x.kind === "board"
      ? "boards"
      : x.kind === "category"
        ? "categories"
        : x.kind === "card"
          ? parent(x.type)
          : x.kind === "course"
            ? "learning"
            : "engineering",
    x.kind === "card" && x.type === "simulator" ? studioPath(x) : x.id,
  );
}

// A named lab wins over a same-named activity. Preserve existing note references.
export function wikiLink(ctx: Context, title: string) {
  const name = title.toLowerCase();
  const match = ctx.cards.find((x) => x.name.toLowerCase() === name);
  if (!match || parent(match.type) === "labs") {
    const topic = ctx.labs.topics.find((x) => x.name.toLowerCase() === name);
    if (topic) return () => ctx.go("labs", topicPath(topic.id, "overview"));
  }
  return match ? () => visit(ctx, match) : null;
}

export function targets(ctx: Context) {
  const records = [...ctx.projects, ...ctx.courses, ...ctx.cards, ...ctx.apps, ...ctx.boards];
  return [
    ...labTargets(ctx),
    ...ctx.courses.flatMap((course) =>
      course.lessons.map((l) => ({
        id: keyFor(course, l),
        name: l.name,
        group: "",
        tone: course.tone,
        icon: GraduationCap,
        label: uiText("Учебна тема") + " · " + course.name,
        run: () => ctx.go("learning", studyPath(course.id, l.id)),
      })),
    ),
    ...records.map((e) => ({
      id: e.id,
      name: e.name,
      group: "group" in e ? e.group : "",
      tone: e.tone,
      icon:
        e.kind === "card"
          ? cardIcons[e.type]
          : {
              category: Tags,
              board: LayoutDashboard,
              app: AppWindow,
              course: GraduationCap,
              project: FolderKanban,
            }[e.kind],
      label:
        e.kind === "card"
          ? recordLabel(ctx, e)
          : {
              category: uiText("Категория"),
              board: uiText("Табло"),
              course: uiText("Learning"),
              project: uiText("Проект"),
              app: uiText("Приложение"),
            }[e.kind],
      run: () => visit(ctx, e),
    })),
    ...collectDecisions(ctx.projects).map((d) => ({
      id: "decision:" + (d.project === simID ? "" : d.project + ":") + d.id,
      name: d.title,
      group: "",
      label: d.projectName + uiText(" · Решение"),
      tone: "blue" as Tone,
      icon: GitFork,
      run: () => ctx.go("engineering", d.project + "~decisions~" + d.id),
    })),
    ...ctx.tasks.map((t) => ({
      id: taskId(t),
      name: t.title,
      group: "",
      label: uiText("Задача · ") + (ctx.projects.find((x) => x.id === t.project)?.name || ""),
      tone: "slate" as Tone,
      icon: ListChecks,
      run: () => ctx.open({ type: "task", entry: t }),
    })),
  ];
}
