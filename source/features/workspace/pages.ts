import { FolderKanban, House, LayoutDashboard, LayoutGrid, ListChecks, Tags } from "lucide-react";
import type { Page } from "@/domain/workspace/model";
import { spaceIcons } from "../shared/icons";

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
