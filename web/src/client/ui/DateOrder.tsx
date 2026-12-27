import { t } from "../i18n";

export function DateOrder({ value, change }: { value: string; change: (order: string) => void }) {
  return (
    <select
      aria-label={t("Подреждане по дата на добавяне")}
      value={value}
      onChange={(e) => change(e.target.value)}
    >
      <option value="">{t("Ръчен ред")}</option>
      <option value="newest">{t("Най-нови първо")}</option>
      <option value="oldest">{t("Най-стари първо")}</option>
    </select>
  );
}
