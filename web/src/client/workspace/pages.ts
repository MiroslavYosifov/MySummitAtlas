import { FolderKanban, House, LayoutDashboard, LayoutGrid, ListChecks, Tags } from "lucide-react";
import { spaceIcons } from "../ui/icons";

export const pageNames = {
  home: "Начало",
  apps: "Приложения",
  projects: "Проекти",
  tasks: "Моите задачи",
  learning: "Learning",
  engineering: "Engineering",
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
  ...spaceIcons,
};

export const menuPages = Object.keys(pageIcons) as Page[];
