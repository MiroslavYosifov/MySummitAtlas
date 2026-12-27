import { widgetNames, type Widget } from "@/shared/workspace/catalog";
import { t } from "../i18n";

export function widgetTitle(w: Widget) {
  const builtIn =
    w.name === widgetNames[w.type] || (w.id === "widget-current" && w.name === "Задачи в ход");
  return builtIn ? t(w.name) : w.name;
}
