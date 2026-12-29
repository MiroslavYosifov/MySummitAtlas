"use client";

import type { Preferences } from "@/shared/workspace/model";
import { AppearanceOptions } from "../ui/Appearance";
import { t as uiText } from "../i18n";
import { Recovery } from "../recovery/Recovery";
import { LibrarySizeSelect } from "../knowledge/LibrarySize";
import { CheckField, Label, Shade } from "../ui/fields";
import type { Context } from "../core/context";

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
      <AppearanceOptions value={draft} change={patch} />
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
      <button type="button" className="s-link" onClick={() => ctx.open({ type: "tutorial" })}>
        {uiText("Въведение: мисия до Марс")}
      </button>
      <div className="s-tip">
        {uiText("Проектите, приложенията и учебният прогрес са свързани с твоя акаунт.")}
      </div>
      <Recovery ctx={ctx} />
    </>
  );
}
