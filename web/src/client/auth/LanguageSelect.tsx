"use client";

import { ChevronDown, Globe2 } from "lucide-react";
import { useState } from "react";
import { languageNames, languages, translate, type Language } from "../i18n";
import { readPreference, useBrowser } from "../useBrowser";

/** The visitor's own choice, or the language the browser asked the server for. */
export function useVisitorLanguage(initial: Language) {
  const [choice, choose] = useState<Language>();
  const stored = useBrowser() ? readPreference("summit-language") : null;
  const language = choice ?? languages.find((item) => item === stored) ?? initial;
  function change(next: Language) {
    choose(next);
    try {
      localStorage.setItem("summit-language", next);
    } catch {}
  }
  return [language, change] as const;
}

export function LanguageSelect({
  language,
  change,
}: {
  language: Language;
  change: (language: Language) => void;
}) {
  const label = translate("Език", language);
  return (
    <label className="s-language" title={label}>
      <Globe2 size={15} aria-hidden="true" />
      <span aria-hidden="true">{language.toUpperCase()}</span>
      <ChevronDown size={13} aria-hidden="true" />
      <select aria-label={label} value={language} onChange={(e) => change(e.target.value as Language)}>
        {languages.map((l) => (
          <option key={l} value={l}>
            {languageNames[l]}
          </option>
        ))}
      </select>
    </label>
  );
}
