"use client";

import { t as uiText } from "../i18n";

export function Meter({ value, tone }: { value: number; tone: string }) {
  return (
    <span
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={uiText("Прогрес")}
      className={"s-meter " + tone}
    >
      <span style={{ width: value + "%" }} />
    </span>
  );
}
