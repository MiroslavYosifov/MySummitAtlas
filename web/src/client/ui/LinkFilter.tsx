import { targets } from "../workspace/navigation";
import { effectiveGraph } from "../workspace/relations";
import type { Context } from "../workspace/context";
import { t } from "../i18n";
export function linkMatches(ctx: Context, mode: string) {
  if (!mode) return () => true;
  const valid = new Set(targets(ctx).map((x) => x.id));
  const connected = new Set(
    effectiveGraph(ctx)
      .pairs.filter(([a, b]) => valid.has(a) && valid.has(b))
      .flat(),
  );
  return (id: string) => connected.has(id) === (mode === "linked");
}
export function LinkFilter({ value, set }: { value: string; set: (mode: string) => void }) {
  return (
    <select
      className="link-mode"
      aria-label={t("Свързани записи")}
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      <option value="">{t("Всички")}</option>
      <option value="linked">{t("Свързани")}</option>
      <option value="free">{t("Без връзка")}</option>
    </select>
  );
}
