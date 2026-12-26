export const languages = ["bg", "en", "ko"] as const;
export type Language = (typeof languages)[number];
