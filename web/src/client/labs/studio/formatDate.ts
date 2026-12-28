import { t as uiText, uiLocale } from "../../i18n";

export const formatDate = (t: number) =>
  new Date(t).toLocaleString(uiLocale(), {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export function shortDate(time: number) {
  const date = new Date(time),
    now = new Date(),
    locale = uiLocale();
  if (date.toDateString() === now.toDateString()) return uiText("Днес").toLocaleLowerCase(locale);
  const year = date.getFullYear() === now.getFullYear() ? "" : " " + date.getFullYear();
  // Bulgarian short months are formatted as numbers ("26.12").
  if (locale === "bg-BG")
    return date.getDate() + " " + date.toLocaleDateString(locale, { month: "long" }).slice(0, 3) + year;
  return date.toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    ...(year ? { year: "numeric" } : {}),
  });
}
