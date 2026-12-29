"use client";

import { groupNames, simAppID, type AppLink } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";
import { Palette } from "lucide-react";
import { CheckField, FormSection, Label, Shade } from "../ui/fields";
import { UrlField } from "./itemFields";

export function AppFields({ item, patch }: { item: AppLink; patch: (change: object) => void }) {
  return (
    <>
      <Label title={uiText("Име")}>
        <input
          data-start
          required
          maxLength={120}
          value={item.name}
          placeholder={uiText("Напр. Hardware Lab")}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </Label>
      {item.id !== simAppID && (
        <UrlField
          required
          title={uiText("Адрес на приложението")}
          value={item.url}
          change={(url) => patch({ url })}
        />
      )}
      <Label title={uiText("Група")}>
        <select
          value={item.group.startsWith("category-") ? "Други" : item.group}
          onChange={(e) => patch({ group: e.target.value })}
        >
          {groupNames.map((g) => (
            <option key={g} value={g}>
              {uiText(g)}
            </option>
          ))}
        </select>
      </Label>
      {(item.id !== simAppID || item.icon === "globe") && (
        <FormSection icon={Palette} title={uiText("Външен вид")}>
          {item.id !== simAppID && (
            <Label title={uiText("Икона или инициали")}>
              <input
                maxLength={8}
                placeholder="⚡"
                value={item.glyph || ""}
                onChange={(e) => patch({ glyph: e.target.value })}
              />
            </Label>
          )}
          {item.icon === "globe" && <Shade value={item.tone} choose={(tone) => patch({ tone })} />}
        </FormSection>
      )}
      <CheckField
        title={uiText("Покажи в любими приложения")}
        value={item.star}
        toggle={() => patch({ star: !item.star })}
      />
    </>
  );
}
