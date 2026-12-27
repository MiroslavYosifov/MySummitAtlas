import { languages } from "./languages";

export const registrationPasswordLength = 8;
export const tutorialStart = "tutorial-v1";

export function registrationLanguage(value: unknown) {
  return languages.find((lang) => lang === value) ?? "bg";
}
