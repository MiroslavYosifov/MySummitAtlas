import type { AppLink, Project, WorkTask, Course, Preferences } from "@/shared/workspace/model";
import type { Page } from "./pages";
import type { LabIndex, Lab, Topic } from "@/shared/labs/labTree";
import type { Widget, Extra, OrderKey, Card, Category, Board, Folder, Graph, Space } from "@/shared/workspace/catalog";
import type { StoreApi } from "./useWorkspace";
import type { Filed } from "./folders";

// After a confirmed deletion, a card stays in its list and a detail page goes back to it.
export type Removing = "stay" | "leave";

export type ExtraModal =
  | { type: "focus"; candidate?: string }
  | { type: "labNode"; entry: Topic; link?: string; removing?: Removing }
  /** A folder made while a lab is added continues with that lab. */
  | { type: "folder"; entry: Folder | Lab; removing?: boolean; pendingTopic?: Topic; link?: string }
  | { type: "move"; item: Filed }
  | { type: "record"; entry: Extra; generate?: boolean; link?: string; removing?: Removing; study?: { courseId: string; lessonId: string } }
  | { type: "tutorial" }
  | { type: "connect"; id: string }
  | { type: "widget"; board: Board; widget?: Widget }
  | { type: "order"; list: { id: string; name: string }[]; scope: OrderKey; title: string };

export type Modal =
  | ExtraModal
  | { type: "app"; entry: AppLink }
  | { type: "planning"; project: Project; kind: "milestone" | "decision" | "title"; id?: number }
  | { type: "project"; entry: Project; removing?: Removing }
  | { type: "course"; entry: Course; removing?: Removing }
  | { type: "task"; entry: WorkTask }
  | { type: "settings" }
  | { type: "film" }
  | { type: "search" }
  | { type: "favorites" }
  | { type: "pins" };

export type Context = {
  labs: LabIndex;
  apps: AppLink[];
  cards: Card[];
  categories: Category[];
  /** Folders of the knowledge base. Folders with labs are in `labs`. */
  folders: Folder[];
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
