"use client";

import { difficulties, repeats, resourceKinds, reviewStates, type Card } from "@/shared/workspace/catalog";
import { t } from "../i18n";
import { Label } from "../ui/fields";

function Pick({
  title,
  none,
  value,
  options,
  change,
}: {
  title: string;
  none: string;
  value?: string;
  options: Record<string, string>;
  change: (value?: string) => void;
}) {
  return (
    <Label title={t(title)}>
      <select value={value ?? ""} onChange={(e) => change(e.target.value || undefined)}>
        <option value="">{t(none)}</option>
        {Object.entries(options).map(([key, name]) => (
          <option key={key} value={key}>
            {t(name)}
          </option>
        ))}
      </select>
    </Label>
  );
}

/** Fields that only one record type has. Shared by the add form and the full editor. */
export function RecordOptions({ card, patch }: { card: Card; patch: (change: object) => void }) {
  if (card.type === "book")
    return (
      <Label title={t("Текуща страница")}>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={100000}
          value={card.page ?? ""}
          placeholder="0"
          onChange={(e) =>
            patch({
              page: e.target.value ? Math.min(100000, Math.max(0, Math.trunc(Number(e.target.value)))) : undefined,
            })
          }
        />
      </Label>
    );
  if (card.type === "resource")
    return (
      <>
        <Pick
          title="Вид"
          none="Автоматично"
          value={card.resourceKind}
          options={resourceKinds}
          change={(resourceKind) => patch({ resourceKind })}
        />
        <Pick
          title="Статус"
          none="Без статус"
          value={card.review}
          options={reviewStates}
          change={(review) => patch({ review })}
        />
      </>
    );
  if (card.type === "exercise")
    return (
      <>
        <Pick
          title="Трудност"
          none="Не е посочена"
          value={card.difficulty}
          options={difficulties}
          change={(difficulty) => patch({ difficulty })}
        />
        <Pick
          title="Повторение"
          none="Никога"
          value={card.repeat}
          options={repeats}
          change={(repeat) => patch({ repeat })}
        />
      </>
    );
  return null;
}
