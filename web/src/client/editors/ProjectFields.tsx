"use client";

import type { Project } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";
import { Palette } from "lucide-react";
import { CheckField, FormSection, Label } from "../ui/fields";
import type { Context } from "../workspace/context";
import { DetailsFields, NameFields, PinField } from "./itemFields";

export function ProjectFields({
  ctx,
  item,
  existing,
  patch,
}: {
  ctx: Context;
  item: Project;
  existing: boolean;
  patch: (change: object) => void;
}) {
  return (
    <>
      <NameFields item={item} patch={patch} />
      <div className="s-pair">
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
        <Label title={uiText("Краен срок")}>
          <input
            type="date"
            value={item.date}
            min="0001-01-01"
            max="9999-12-31"
            onChange={(e) => patch({ date: e.target.value })}
          />
        </Label>
      </div>
      <FormSection icon={Palette} title={uiText("Бележки и външен вид")}>
        <DetailsFields item={item} patch={patch} />
        <PinField item={item} patch={patch} />
      </FormSection>
      {existing && (
        <CheckField
          title={uiText("Архивирай проекта")}
          value={item.archived}
          toggle={() => patch({ archived: !item.archived })}
        />
      )}
    </>
  );
}
