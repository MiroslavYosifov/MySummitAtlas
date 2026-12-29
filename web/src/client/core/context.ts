import type { AppLink, Project, WorkTask, Course, Preferences } from "@/shared/workspace/model";
import type { Page } from "./pages";
import type { LabIndex, LabNode, Topic } from "@/shared/labs/labTree";
import type { Widget, Extra, OrderKey, Card, Category, Board, Graph, Space } from "@/shared/workspace/catalog";
import type { StoreApi } from "./useWorkspace";

export type ExtraModal =
  | { type: "focus"; candidate?: string }
  | { type: "labNode"; entry: LabNode; pendingTopic?: Topic }
  | { type: "record"; entry: Extra; generate?: boolean; confirmRemove?: boolean | "detail"; study?: { courseId: string; lessonId: string } }
  | { type: "connect"; id: string; labResources?: boolean }
  | { type: "widget"; board: Board; widget?: Widget }
  | { type: "order"; list: { id: string; name: string }[]; scope: OrderKey; title: string };

export type Modal =
  | ExtraModal
  | { type: "app"; entry: AppLink }
  | { type: "planning"; project: Project; kind: "milestone" | "decision" | "title"; id?: number }
  | { type: "project"; entry: Project }
  | { type: "course"; entry: Course; confirmRemove?: boolean }
  | { type: "task"; entry: WorkTask }
  | { type: "settings" }
  | { type: "search" }
  | { type: "favorites" }
  | { type: "pins" };

export type Context = {
  labs: LabIndex;
  apps: AppLink[];
  cards: Card[];
  categories: Category[];
  boards: Board[];
  graph: Graph;
  spaces: Space[];
  go: (page: Page, id?: string, keepScroll?: boolean) => void;
  projects: Project[];
  tasks: WorkTask[];
  courses: Course[];
  prefs: Preferences;
  api: StoreApi;
  open: (modal: Modal | null) => void;
  visitProject: (p: Project) => void;
  visitCourse: (c: Course) => void;
  addTask: (pid?: string, fields?: Partial<Pick<WorkTask, "milestone" | "decision" | "status">>) => void;
  addProject: () => void;
  addCourse: () => void;
  addApp: () => void;
};
