"use client";

import { CalendarDays, GitFork } from "lucide-react";
import type { Project } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";
import { Label } from "../ui/fields";
import type { Context } from "../core/context";
import { displayDate } from "../i18n/format";
import { colorPanel, type Panel } from "../resources/ResourceEditor";
import { itemLink, type ItemProps } from "./itemFields";

export function projectPanels({ ctx, item, patch }: ItemProps<Project> & { ctx: Context }): Panel[] {
  const required = ctx.projects.find((p) => p.id === item.requires);
  return [
    {
      id: "date",
      icon: <CalendarDays size={15} />,
      label: item.date ? displayDate(item.date) : uiText("Краен срок"),
      title: uiText("Краен срок"),
      active: !!item.date,
      body: (
        <Label title={uiText("Краен срок")}>
          <input
            type="date"
            value={item.date}
            min="0001-01-01"
            max="9999-12-31"
            onChange={(e) => patch({ date: e.target.value })}
          />
        </Label>
      ),
    },
    {
      id: "requires",
      icon: <GitFork size={15} />,
      label: required?.name ?? uiText("Без зависимост"),
      title: uiText("Зависи от проект"),
      active: !!required,
      body: (
        <Label title={uiText("Зависи от проект")}>
          <select
            value={item.requires || ""}
            onChange={(e) => patch({ requires: e.target.value || undefined })}
          >
            <option value="">{uiText("Без зависимост")}</option>
            {ctx.projects
              .filter((x) => x.id !== item.id && x.requires !== item.id)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
          </select>
        </Label>
      ),
    },
    itemLink({ item, patch }),
    colorPanel(item.tone, (tone) => patch({ tone })),
  ];
}
