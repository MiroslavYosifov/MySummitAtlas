"use client";

import { Clock3, Pencil } from "lucide-react";
import { displayTime } from "../workspace/dates";
import { useBrowser } from "../useBrowser";
import { currentLanguage, t } from "../i18n";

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

export function CardTime({ createdAt, updatedAt }: { createdAt?: number; updatedAt?: number }) {
  const browser = useBrowser();
  const stamp = createdAt || updatedAt;
  const date = stamp && new Date(stamp);
  if (!date || !Number.isFinite(date.getTime())) {
    return (
      <span className="card-time" title={t("Няма дата на добавяне")}>
        {t("Без дата")}
      </span>
    );
  }
  const label = createdAt ? t("Добавен на") : t("Последна промяна");
  const Icon = createdAt ? Clock3 : Pencil;
  const pad = (value: number) => String(value).padStart(2, "0");
  const day = pad(date.getDate()),
    month = pad(date.getMonth() + 1),
    year = date.getFullYear();
  const calendar = {
    bg: [day, month, year].join("."),
    en: [day, month, year].join("/"),
    ko: [year, month, day].join("."),
  };
  const full = browser ? label + " · " + displayTime(stamp) : label;
  return (
    <time className="card-time" dateTime={date.toISOString()} title={full} aria-label={full}>
      <span>{browser && calendar[currentLanguage()]}</span>
      <span>
        <Icon size={12} aria-hidden="true" />
        {browser && pad(date.getHours()) + ":" + pad(date.getMinutes())}
      </span>
    </time>
  );
}
