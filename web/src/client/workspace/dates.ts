import { uiLocale } from "../i18n";
import type { Todo } from "@/shared/workspace/model";

export function nextDate(date: string, repeat: NonNullable<Todo["repeat"]>) {
  const now = new Date(),
    start =
      date ||
      [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
      ].join("-");
  const d = new Date(start + "T12:00:00Z");
  if (repeat === "monthly") {
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + 1);
    const last = new Date(d);
    last.setUTCMonth(last.getUTCMonth() + 1);
    last.setUTCDate(0);
    d.setUTCDate(Math.min(last.getUTCDate(), day));
  } else d.setUTCDate(d.getUTCDate() + (repeat === "daily" ? 1 : 7));
  return d.toISOString().slice(0, 10);
}

export function displayDate(d: string) {
  return d
    ? new Date(d + "T12:00:00").toLocaleDateString(uiLocale(), {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";
}
