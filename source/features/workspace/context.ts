import type { AppLink, Project, WorkTask, Course, Preferences, Modal } from "@/domain/workspace/model";
import type { Card, Category, Board, Graph, Space } from "@/domain/workspace/catalog";
import type { StoreApi } from "./useWorkspace";

export type Context = {
  labs: import("@/domain/labs/labTree").LabIndex;
  apps: AppLink[];
  cards: Card[];
  categories: Category[];
  boards: Board[];
  graph: Graph;
  spaces: Space[];
  go: (page: import("@/domain/workspace/model").Page, id?: string, keepScroll?: boolean) => void;
  projects: Project[];
  tasks: WorkTask[];
  courses: Course[];
  prefs: Preferences;
  api: StoreApi;
  open: (modal: Modal | null) => void;
  visitProject: (p: Project) => void;
  visitCourse: (c: Course) => void;
  addTask: (pid?: string, links?: { milestone?: number; decision?: number }) => void;
  addProject: () => void;
  addCourse: () => void;
  addApp: () => void;
};
