import {
  FolderKanban, Compass,
  GraduationCap,
  LibraryBig,
  FlaskConical,
  GitFork,
  BookText,
  FileCode2,
  NotebookPen,
  BookOpen,
  Globe,
  ChartNoAxesCombined,
  Lightbulb,
  SquareCheck,
  Target,
  CalendarDays,
} from "lucide-react";

export const spaceIcons = {
  engineering: FolderKanban,
  personal: Compass,
  learning: GraduationCap,
  knowledge: LibraryBig,
  labs: FlaskConical,
};

export const spaceColors = {
  engineering: "blue",
  personal: "pink",
  learning: "violet",
  knowledge: "orange",
  labs: "teal",
};

export const cardIcons = {
  decision: GitFork,
  doc: BookText,
  sheet: FileCode2,
  note: NotebookPen,
  book: BookOpen,
  resource: Globe,
  simulator: ChartNoAxesCombined,
  experiment: Lightbulb,
  exercise: SquareCheck,
  goal: Target,
  plan: CalendarDays,
  application: GraduationCap,
};
