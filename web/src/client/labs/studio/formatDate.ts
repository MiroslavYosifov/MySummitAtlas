import { uiLocale } from "../../i18n";

export const formatDate = (t: number) =>
  new Date(t).toLocaleString(uiLocale(), {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
