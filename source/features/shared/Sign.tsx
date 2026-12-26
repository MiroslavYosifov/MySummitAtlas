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
  Globe,
} from "lucide-react";
import { type AppLink, type Course, type Project, simID } from "@/domain/workspace/model";
import type { Extra } from "@/domain/workspace/catalog";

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

export function Sign({
  item,
}: {
  item: AppLink | Course | Project | Extra | import("@/domain/labs/labTree").LabNode;
}) {
  if (item.kind === "lab" || item.kind === "topic") {
    const Symbol = item.kind === "lab" ? FolderClosed : Layers;
    return (
      <span className="s-symbol violet">
        <Symbol />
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
      <img
        className={"s-logo s-" + item.icon}
        src={item.icon === "sim" ? "/favicon.svg" : "/hub/" + item.icon + ".svg"}
        alt=""
      />
    ) : (
      <span className={"s-symbol " + item.tone}>
        <Globe />
      </span>
    );
  if (item.kind === "project")
    return item.id === simID ? (
      <img className="s-logo s-sim" src="/favicon.svg" alt="" />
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
