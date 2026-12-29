import { uiLocale } from ".";

export function displayDate(d: string) {
  return d
    ? new Date(d + "T12:00:00").toLocaleDateString(uiLocale(), {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";
}

export function displayTime(timestamp: number) {
  return new Date(timestamp).toLocaleString(uiLocale(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}
