import { FolderKanban, House, LayoutDashboard, LayoutGrid, ListChecks, Tags } from "lucide-react";
import { spaceIcons } from "../ui/icons";

export const pageNames = {
  home: "Начало",
  apps: "Приложения",
  projects: "Проекти",
  tasks: "Моите задачи",
  learning: "Learning",
  engineering: "Проекти",
  knowledge: "Knowledge Base",
  labs: "Labs",
  personal: "Personal",
  boards: "Моите табла",
  categories: "Категории",
};
export type Page = keyof typeof pageNames;

export const pageIcons = {
  home: House,
  apps: LayoutGrid,
  projects: FolderKanban,
  tasks: ListChecks,
  boards: LayoutDashboard,
  categories: Tags,
  personal: spaceIcons.personal,
  engineering: spaceIcons.engineering,
  learning: spaceIcons.learning,
  knowledge: spaceIcons.knowledge,
  labs: spaceIcons.labs,
};

export const menuPages = Object.keys(pageIcons) as Page[];
