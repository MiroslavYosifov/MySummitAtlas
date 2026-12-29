"use client";

import {
  Network,
  Braces,
  Cpu,
  BookOpen,
  Database,
  Layers,
  Calculator,
  Monitor,
  FolderClosed,
  LayoutDashboard,
  Tags,
  FileText,
  Code,
  SquareCheck,
  Globe,
} from "lucide-react";
import { type AppLink, type Course, type Project, simID } from "@/shared/workspace/model";
import type { Extra, Folder } from "@/shared/workspace/catalog";

export const symbolsMap = {
  network: Network,
  braces: Braces,
  cpu: Cpu,
  book: BookOpen,
  data: Database,
  layers: Layers,
  math: Calculator,
  screen: Monitor,
};

// Records of the knowledge base look the same here as on their cards.
const recordSigns = {
  sheet: [Code, "teal"],
  note: [FileText, "orange"],
  book: [BookOpen, "pink"],
  resource: [Globe, "blue"],
  exercise: [SquareCheck, "violet"],
} as const;

export function Sign({
  item,
}: {
  item: AppLink | Course | Project | Extra | Folder | import("@/shared/labs/labTree").LabNode;
}) {
  if (item.kind === "lab" || item.kind === "folder" || item.kind === "topic") {
    const Symbol = item.kind === "topic" ? Layers : FolderClosed;
    return (
      <span className="s-symbol violet">
        <Symbol />
      </span>
    );
  }
  if (item.kind === "card" && item.type in recordSigns) {
    const [Icon, tone] = recordSigns[item.type as keyof typeof recordSigns];
    return (
      <span className={"s-symbol " + tone}>
        <Icon />
      </span>
    );
  }
  if (item.kind === "board" || item.kind === "card" || item.kind === "category") {
    const Icon = item.kind === "board" ? LayoutDashboard : item.kind === "category" ? Tags : FileText;
    return (
      <span className={"s-symbol " + item.tone}>
        <Icon />
      </span>
    );
  }
  if (item.kind === "app" && item.glyph)
    return <span className={"s-symbol " + item.tone}>{item.glyph}</span>;
  if (item.kind === "app" && item.icon === "hardware")
    return (
      <span className="s-symbol orange">
        <Cpu />
      </span>
    );
  if (item.kind === "app")
    return item.icon !== "globe" ? (
      <img className={"s-logo s-" + item.icon} src={"/hub/" + item.icon + ".svg"} alt="" />
    ) : (
      <span className={"s-symbol " + item.tone}>
        <Globe />
      </span>
    );
  if (item.kind === "project")
    return item.id === simID ? (
      <img className="s-logo s-sim" src="/hub/sim.svg" alt="" />
    ) : (
      <span className={"s-symbol " + item.tone}>
        <FolderClosed />
      </span>
    );
  const Icon = symbolsMap[item.symbol];
  return (
    <span className={"s-symbol " + item.tone}>
      <Icon />
    </span>
  );
}
