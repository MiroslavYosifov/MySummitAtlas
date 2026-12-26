"use client";

import { Info, RotateCcw, X } from "lucide-react";
import type { StoreApi } from "../workspace/useWorkspace";
import { t as uiText } from "../i18n";
import { ButtonIcon } from "./ButtonIcon";

export function Notice({ api, inline = false }: { api: StoreApi; inline?: boolean }) {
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
