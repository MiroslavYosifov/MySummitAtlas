import {
  FolderKanban,
  Flag,
  Route,
  Waves,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  Tags,
} from "lucide-react";
import { spaceIcons } from "../ui/icons";

export const pageNames = {
  home: "Начало",
  apps: "Приложения",
  projects: "Проекти",
  tasks: "Моите задачи",
  learning: "Обучение",
  engineering: "Проекти",
  knowledge: "База знания",
  labs: "Лабове",
  personal: "Лични",
  boards: "Моите табла",
  categories: "Категории",
};
export type Page = keyof typeof pageNames;

export const pageIcons = {
  home: Flag,
  apps: LayoutGrid,
  projects: FolderKanban,
  tasks: ListChecks,
  boards: LayoutDashboard,
  categories: Tags,
  personal: spaceIcons.personal,
  engineering: Route,
  learning: spaceIcons.learning,
  knowledge: Waves,
  labs: spaceIcons.labs,
};

export const menuPages = Object.keys(pageIcons) as Page[];
