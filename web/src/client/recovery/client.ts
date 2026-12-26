"use client";

import { t as uiText } from "../i18n";

const endpoint = "/api/recovery";

export async function call<T = void>(query = "", body?: object | string): Promise<T> {
  const r = await fetch(
    endpoint + query,
    body
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) }
      : { cache: "no-store" },
  );
  if (!r.ok)
    throw Error(
      r.status === 409
        ? uiText("Има промяна, активно генериране или твърде много платна. Обнови и опитай пак.")
        : r.status === 400
          ? uiText("Невалиден архив. Данните не са променени.")
          : r.status === 413
            ? uiText("Файлът е твърде голям.")
            : uiText("Неуспешна връзка. Опитай пак."),
    );
  return r.json();
}
