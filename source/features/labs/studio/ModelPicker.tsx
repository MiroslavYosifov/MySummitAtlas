"use client";
import { t as uiText } from "@/i18n";

import { useState, useEffect } from "react";
import { standard, efforts, rates, models, type Options, allows } from "@/domain/labs/models";
import { money, size, type Mode } from "@/domain/labs/types";
export function useOptions() {
  const [opt, set] = useState<Options>(standard);
  useEffect(() => {
    try {
      const { model, effort } = JSON.parse(localStorage.getItem("summit-labs-model") || "{}");
      if (models.includes(model) && efforts.includes(effort) && allows(model, effort))
        set({ model, effort });
    } catch {}
  }, []);
  const change = (p: Partial<Options>) => {
    set((o) => {
      const n = { ...o, ...p };
      if (!allows(n.model, n.effort)) n.effort = "low";
      try {
        localStorage.setItem("summit-labs-model", JSON.stringify({ model: n.model, effort: n.effort }));
      } catch {}
      return n;
    });
  };
  return { opt, change };
}
export type Picking = ReturnType<typeof useOptions>;
export function ModelPicker({
  prefs,
  disabled,
  mode,
  source,
  prompt,
}: {
  prefs: Picking;
  disabled: boolean;
  mode: Mode;
  source: string;
  prompt: string;
}) {
  const { opt: o, change } = prefs;
  const [error, warn] = useState("");
  const r = rates[o.model],
    cost =
      (Math.ceil(size((o.selection || source) + prompt + (o.attachment || "")) / 3) +
        1250 +
        (o.image ? 1200 : 0)) *
        r.input +
      (mode === "ask" ? 500 : source ? 1400 : 4500) * r.output;
  async function attach(f: File) {
    warn("");
    if (["image/jpeg", "image/png", "image/webp"].includes(f.type)) {
      if (f.size > 620000) {
        warn(uiText("Избери снимка до 620 KB."));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => change({ image: String(reader.result), attachment: undefined });
      reader.readAsDataURL(f);
    } else if (/\.(txt|md|js|ts|css|html|json|csv|py|sql|tsx|jsx)$/i.test(f.name) && f.size <= 15000)
      change({ image: undefined, attachment: f.name.slice(0, 120) + "\n" + (await f.text()) });
    else warn(uiText("Текстов файл до 15 KB или PNG, WebP, JPEG до 620 KB."));
  }
  return (
    <div className="u-stack u-picker">
      <div className="u-line">
        <small>{uiText("Разсъждение")}</small>
        <select
          aria-label={uiText("Разсъждение")}
          disabled={disabled}
          value={o.effort}
          title={uiText("Степен на разсъждение")}
          onChange={(e) => change({ effort: e.target.value as Options["effort"] })}
        >
          {efforts
            .filter((x) => allows(o.model, x))
            .map((x) => (
              <option key={x}>{x}</option>
            ))}
        </select>
      </div>
      <div className="u-line">
        <small title={uiText("Вход / изход за 1 млн. токена · ориентир при типична дължина на отговора. Реалното потребление зависи и от разсъждението.")}>
          ${r.input} / ${r.output}{" "}{uiText("за 1 млн. · ≈")}{" "}{money(cost, 4)}
        </small>
        <label className="s-link" title={uiText("Текст до 15 KB или изображение до 620 KB")}>
          {uiText("+ Файл")}
          <input
            disabled={disabled}
            type="file"
            style={{ display: "none" }}
            accept=".txt,.md,.js,.ts,.json,.css,.html,.csv,.py,.sql,.jsx,.tsx,image/png,image/webp,image/jpeg"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void attach(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {(o.image || o.attachment) && (
        <button
          disabled={disabled}
          type="button"
          className="s-link"
          onClick={() => change({ image: undefined, attachment: undefined })}
        >
          {o.image ? uiText("Изображение") : o.attachment?.split("\n")[0]}{" "}{uiText("· Премахни ×")}
        </button>
      )}
      {o.selection && (
        <button
          type="button"
          className="s-link"
          disabled={disabled}
          onClick={() => change({ selection: undefined })}
        >
          {uiText("Само маркираният код ·")}{" "}{o.selection.length}{" "}{uiText("знака ×")}
        </button>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
