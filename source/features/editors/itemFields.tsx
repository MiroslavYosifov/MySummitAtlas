"use client";

import { simAppID, type AppLink, type Course, type Project } from "@/domain/workspace/model";
import { t as uiText } from "@/i18n";
import { CheckField, Label, Shade } from "../shared/fields";

export function NameFields({
  item,
  patch,
}: {
  item: AppLink | Course | Project;
  patch: (change: object) => void;
}) {
  return (
    <>
      <Label title={uiText("Име")}>
        <input
          data-start
          required
          maxLength={120}
          value={item.name}
          placeholder={
            item.kind === "app"
              ? uiText("Напр. Hardware Lab")
              : item.kind === "course"
                ? uiText("Напр. Линейна алгебра")
                : uiText("Напр. Game Editor")
          }
          onChange={(e) => patch({ name: e.target.value })}
        />
      </Label>
      {item.id !== simAppID && (
        <Label title={item.kind === "app" ? uiText("Адрес на приложението") : uiText("Връзка към ресурс (по избор)")}>
          <input
            maxLength={2500}
            type="text"
            inputMode="url"
            required={item.kind === "app"}
            placeholder="https://"
            value={item.url}
            onChange={(e) => patch({ url: e.target.value })}
          />
        </Label>
      )}
    </>
  );
}

export function DetailsFields({
  item,
  patch,
}: {
  item: Course | Project;
  patch: (change: object) => void;
}) {
  return (
    <>
      <Shade value={item.tone} choose={(tone) => patch({ tone })} />
      <Label title={uiText("Бележки")}>
        <textarea
          rows={3}
          value={item.details}
          placeholder={
            item.kind === "course"
              ? uiText("Цел и материали за преглед")
              : uiText("Цел, обхват и следващи стъпки")
          }
          maxLength={8000}
          onChange={(e) => patch({ details: e.target.value })}
        />
      </Label>
    </>
  );
}

export function PinField({
  item,
  patch,
}: {
  item: Course | Project;
  patch: (change: object) => void;
}) {
  return (
    <CheckField
      title={uiText("Закачи в страничното меню")}
      value={item.pin}
      toggle={() => patch({ pin: !item.pin })}
    />
  );
}
