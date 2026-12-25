// UI strings are separate from persisted records and model data.
// The browser sets its locale after hydration. The server always renders the
// original Bulgarian UI; no mutable account preferences are shared on the server.
import translations from "./translations.json";

export const languages = ["bg", "en", "ko"] as const;
export type Language = (typeof languages)[number];
export const languageNames: Record<Language, string> = {
  bg: "Български", en: "English", ko: "한국어",
};
const messages: Record<string, readonly [string, string] | readonly string[]> = translations;
let browserLanguage: Language = "bg";
export function setUiLanguage(language: Language) {
  if (typeof window !== "undefined") browserLanguage = language;
}
export function translate(text: string, language: Language): string {
  if (language === "bg" || !text) return text;
  const col = language === "en" ? 0 : 1;
  if (Object.hasOwn(messages, text)) return messages[text][col];
  const trimmed = text.trim();
  if (Object.hasOwn(messages, trimmed)) {
    const start = text.match(/^\s*/)?.[0] || "";
    const end = text.match(/\s*$/)?.[0] || "";
    return start + messages[trimmed][col] + end;
  }
  return text;
}
export function t(text: string): string {
  return translate(text, typeof window === "undefined" ? "bg" : browserLanguage);
}
export function uiLocale(): string {
  const language = typeof window === "undefined" ? "bg" : browserLanguage;
  return { bg: "bg-BG", en: "en-GB", ko: "ko-KR" }[language];
}
