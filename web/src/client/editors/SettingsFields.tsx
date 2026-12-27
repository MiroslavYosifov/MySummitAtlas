"use client";

import type { Preferences } from "@/shared/workspace/model";
import { languageNames, languages, t as uiText, type Language } from "../i18n";
import { Recovery } from "../recovery/Recovery";
import { LibrarySizeSelect } from "../knowledge/LibrarySize";
import { CheckField, Label, Shade } from "../ui/fields";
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
  const compact = draft.compact ?? true;
  const quickNote = draft.quickNote ?? true;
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
      <div>
        <b>{uiText("Основен цвят")}</b>
        <Shade value={draft.accent || "violet"} choose={(accent) => patch({ accent })} />
      </div>
      <CheckField
        title={uiText("Компактен изглед")}
        value={compact}
        toggle={() => patch({ compact: !compact })}
      />
      <Label title={uiText("Размер на картите в База знания")}>
        <LibrarySizeSelect value={draft.librarySize} change={(librarySize) => patch({ librarySize })} />
      </Label>
      <CheckField
        title={uiText("Показвай бърз бутон за нова бележка")}
        value={quickNote}
        toggle={() => patch({ quickNote: !quickNote })}
      />
      <div className="s-tip">
        {uiText("Проектите, приложенията и учебният прогрес са свързани с твоя акаунт.")}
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
