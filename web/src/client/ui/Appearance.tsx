"use client";

import { currentLanguage, languageNames, languages, t } from "../i18n";
import type { Preferences } from "@/shared/workspace/model";

const options = [
  ["light", "Светла"],
  ["dark", "Тъмна"],
  ["auto", "Системна"],
] as const;

function Landscape({ theme }: { theme: NonNullable<Preferences["theme"]> }) {
  return (
    <svg className="theme-view" viewBox="0 0 80 50" aria-hidden="true">
      <rect width="80" height="50" fill="#f7d8cb" />
      <circle cx="18" cy="13" r="5.5" fill="#ffd46a" />
      <path d="M0 42 20 27 33 36 51 17 70 34 80 29V50H0Z" fill="#9997c4" />
      <path d="M0 45Q14 40 33 43T64 40L80 38V50H0Z" fill="#424783" />
      {theme !== "light" && (
        <g style={{ clipPath: theme === "auto" ? "polygon(64% 0,100% 0,100% 100%,38% 100%)" : undefined }}>
          <rect width="80" height="50" fill="#16293e" />
          <circle cx="69" cy="13" r="5.5" fill="#edf6ff" />
          <circle cx="72" cy="11" r="5" fill="#16293e" />
          <path d="M0 42 20 27 33 36 51 17 70 34 80 29V50H0Z" fill="#2a5269" />
          <path d="M0 45Q14 40 33 43T64 40L80 38V50H0Z" fill="#091827" />
        </g>
      )}
    </svg>
  );
}

type Appearance = Pick<Preferences, "theme" | "language">;

export function AppearanceOptions({
  value,
  change,
  disabled,
}: {
  value: Appearance;
  change: (patch: Appearance) => void;
  disabled?: boolean;
}) {
  const language = value.language ?? "bg";
  return (
    <div className="appearance">
      <div role="group" aria-label={t("Тема на интерфейса")}>
        <b>{currentLanguage() === "bg" ? "Тема" : t("Тема на интерфейса")}</b>
        {options.map(([theme, label]) => (
          <button
            type="button"
            className="theme-choice"
            key={theme}
            disabled={disabled}
            aria-pressed={(value.theme ?? "auto") === theme}
            onClick={() => change({ theme })}
          >
            <Landscape theme={theme} />
            {t(label)}
          </button>
        ))}
      </div>
      <div role="group" aria-label={t("Език")}>
        <b>{t("Език")}</b>
        {languages.map((code) => (
          <button
            type="button"
            className="language-choice"
            key={code}
            lang={code}
            disabled={disabled}
            aria-pressed={language === code}
            onClick={() => change({ language: code })}
          >
            {languageNames[code]}
          </button>
        ))}
      </div>
    </div>
  );
}
