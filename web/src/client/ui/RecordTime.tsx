"use client";

import { Clock3 } from "lucide-react";
import { displayTime } from "../workspace/dates";
import { useBrowser } from "../useBrowser";
import { t } from "../i18n";

export function RecordTime({ createdAt, updatedAt }: { createdAt?: number; updatedAt?: number }) {
  const browser = useBrowser();
  const timestamp = createdAt ?? updatedAt;
  return (
    <small className="record-time">
      <Clock3 size={14} aria-hidden="true" />
      {timestamp ? (
        <>
          {createdAt ? t("Добавен на") : t("Последна промяна")}{" "}
          <time dateTime={new Date(timestamp).toISOString()}>{browser && displayTime(timestamp)}</time>
        </>
      ) : (
        t("Няма дата на добавяне")
      )}
    </small>
  );
}
