"use client";

import { Info, RotateCcw, X } from "lucide-react";
import { t as uiText } from "../i18n";
import { ButtonIcon } from "./ButtonIcon";

/** Whoever saves the records also reports what went wrong. */
type Problem = { error: string; setError: (text: string) => void; refresh: (manual?: boolean) => Promise<unknown> };

export function Notice({ api, inline = false }: { api: Problem; inline?: boolean }) {
  if (!api.error) return null;
  return (
    <div role="alert" className="s-error">
      <Info size={17} />
      <span>{uiText(api.error)}</span>
      {!inline && (
        <button onClick={() => void api.refresh(true)}>
          <RotateCcw size={15} />
          {uiText("Обнови")}
        </button>
      )}
      <ButtonIcon label={uiText("Скрий")} click={() => api.setError("")}>
        <X size={16} />
      </ButtonIcon>
    </div>
  );
}
