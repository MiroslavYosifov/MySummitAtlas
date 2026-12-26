"use client";

import type { Preferences } from "@/domain/workspace/model";
import { languageNames, languages, t as uiText, type Language } from "@/i18n";
import { Recovery } from "../recovery/Recovery";
import { CheckField, Label, Shade } from "../shared/fields";
import type { Context } from "../workspace/context";

export function SettingsFields({
  ctx,
  draft,
  patch,
}: {
  ctx: Context;
  draft: Preferences;
  patch: (change: object) => void;
}) {
  return (
    <>
      <Label title={uiText("Как да се обръщам към теб")}>
        <input
          data-start
          maxLength={40}
          placeholder={uiText("Име")}
          value={draft.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </Label>
      <Label title={uiText("Език")}>
        <select value={draft.language || "bg"} onChange={(e) => patch({ language: e.target.value as Language })}>
          {languages.map((language) => <option key={language} value={language}>{languageNames[language]}</option>)}
        </select>
      </Label>
      <CheckField
        title={uiText("Отваряй външните приложения в нов раздел")}
        value={draft.external}
        toggle={() => patch({ external: !draft.external })}
      />
      <Label title={uiText("Начален екран")}>
        <select
          value={ctx.boards.some((b) => b.id === draft.start) ? draft.start : ""}
          onChange={(e) => patch({ start: e.target.value })}
        >
          <option value="">{uiText("Начало")}</option>
          {ctx.boards.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </Label>
      <div>
        <b>{uiText("Основен цвят")}</b>
        <Shade value={draft.accent || "violet"} choose={(accent) => patch({ accent })} />
      </div>
      <CheckField
        title={uiText("Компактен изглед")}
        value={!!draft.compact}
        toggle={() => patch({ compact: !draft.compact })}
      />
      <CheckField
        title={uiText("Скрий поздрава и панорамата")}
        value={!!draft.hideHero}
        toggle={() => patch({ hideHero: !draft.hideHero })}
      />
      <div className="s-tip">
        {uiText("Проектите, приложенията и учебният прогрес са свързани с твоя акаунт. Всеки проект в Engineering има свои задачи, етапи и решения.")}
      </div>
      <Label title={uiText("Тема на интерфейса")}>
        <select value={draft.theme || "auto"} onChange={(e) => patch({ theme: e.target.value })}>
          <option value="auto">{uiText("Според устройството")}</option>
          <option value="light">{uiText("Светла")}</option>
          <option value="dark">{uiText("Тъмна")}</option>
        </select>
      </Label>
      <Recovery ctx={ctx} />
    </>
  );
}
