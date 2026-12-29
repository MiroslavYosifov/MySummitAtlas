"use client";

import type { Course, Project } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";
import { Label } from "../ui/fields";
import { linkPanel } from "../resources/ResourceEditor";

export type ItemProps<T extends Course | Project> = { item: T; patch: (change: object) => void };

export function UrlField({
  value,
  title,
  required,
  change,
}: {
  value: string;
  title: string;
  required?: boolean;
  change: (url: string) => void;
}) {
  return (
    <Label title={title}>
      <input
        maxLength={2500}
        type="text"
        inputMode="url"
        required={required}
        placeholder="https://"
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </Label>
  );
}

export function itemLink({ item, patch }: ItemProps<Course | Project>) {
  return linkPanel(
    item.url,
    <UrlField
      title={uiText("Връзка към ресурс (по избор)")}
      value={item.url}
      change={(url) => patch({ url })}
    />,
  );
}
