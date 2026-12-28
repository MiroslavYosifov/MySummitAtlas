export const languages = ["bg", "en", "ko"] as const;
export type Language = (typeof languages)[number];

/** First supported language in an Accept-Language header. Browsers list them by preference. */
export function preferredLanguage(header: string | null): Language {
  for (const item of (header ?? "").toLowerCase().split(",")) {
    const code = item.trim().split(/[-;]/)[0];
    const match = languages.find((language) => language === code);
    if (match) return match;
  }
  return "en";
}
