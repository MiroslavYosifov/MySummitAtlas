"use client";

import { LayoutDashboard } from "lucide-react";
import type { Context } from "./context";
import { t as uiText } from "@/i18n";
import { spaceIcons, spaceColors } from "../shared/icons";
import { pageNames } from "@/domain/workspace/model";

export function Jump({ ctx }: { ctx: Context }) {
  return (
    <nav className="x-jump" aria-label={uiText("Пространства")}>
      {ctx.spaces.map((k) => {
        const Icon = spaceIcons[k];
        return (
          <a key={k} href={"#" + k}>
            <span className={"s-symbol " + spaceColors[k]}>
              <Icon />
            </span>
            {uiText(pageNames[k])}
          </a>
        );
      })}
      <a href="#boards" className="x-boards-link">
        <span className="s-symbol slate">
          <LayoutDashboard />
        </span>
        {uiText("Моите табла")}
      </a>
    </nav>
  );
}
