"use client";

import { useState } from "react";
import { currentLanguage, t } from "../i18n";
import type { Context } from "../core/context";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { removeRecords } from "./cleanup";
import { journey } from "./mars";
import { finale, starting } from "./progress";

/** Continues or restarts the tutorial and removes the records made in it. Opened from the settings. */
export default function Manage({ ctx }: { ctx: Context }) {
  const progress = ctx.prefs.tutorial;
  const session = progress?.session;
  const records = session ? journey.records(ctx, session) : [];
  const [kept, keep] = useState<string[]>([]);
  const [working, work] = useState(false);
  const close = () => !working && ctx.open(null);
  const chosen = records.filter((r) => !kept.includes(r.id));
  const running = progress?.status === "active" || progress?.status === "paused";
  const disabled = working || ctx.api.saving;

  async function start(fresh: boolean) {
    const tutorial = fresh || !progress || !session ? starting(journey) : { ...progress, status: "active" as const };
    if (!(await ctx.api.store({ ...ctx.prefs, tutorial }, ""))) return;
    ctx.open(null);
    const step = tutorial.step === finale ? undefined : (journey.steps.find((s) => s.id === tutorial.step) ?? journey.steps[0]);
    const place = step?.at({ ctx, page: "home", detail: "", session: tutorial.session! });
    if (place) ctx.go(place.page, place.detail);
  }
  async function remove() {
    work(true);
    if (await removeRecords(ctx, chosen.map((r) => r.id))) {
      // The records that were kept belong to the person from now on.
      const status = progress!.status === "done" ? "done" : "skipped";
      const tutorial = { id: progress!.id, version: progress!.version, status } as const;
      if (await ctx.api.store({ ...ctx.prefs, tutorial }, t("Примерните записи са в кошчето"))) {
        ctx.open(null);
        ctx.go("home");
      }
    }
    work(false);
  }
  return (
    <Dialog compact title={journey.name} close={close}>
      <div className="s-fields tour-manage">
        <p>{t("Примерна мисия, която показва как работят секциите заедно. Отнема 3–5 минути.")}</p>
        <div className="u-line">
          {running && (
            <button type="button" className="s-btn accent" disabled={disabled} onClick={() => void start(false)}>
              {t("Продължи")}
            </button>
          )}
          <button type="button" className={"s-btn" + (running ? "" : " accent")} disabled={disabled} onClick={() => void start(true)}>
            {t(session ? "Започни отначало" : "Започни мисията")}
          </button>
        </div>
        {records.length > 0 && (
          <>
            <h3>{t("Примерни записи")}</h3>
            <p className="x-muted">
              {t("Махни отметката на това, което искаш да остане твое. Останалото отива в кошчето заедно с промените ти в него. Другите ти записи не се променят.")}
            </p>
            {records.map((record) => (
              <label key={record.id} className="u-line">
                <input
                  type="checkbox"
                  checked={!kept.includes(record.id)}
                  disabled={disabled}
                  onChange={() => keep(kept.includes(record.id) ? kept.filter((id) => id !== record.id) : [...kept, record.id])}
                />
                <span>
                  {record.name} <small>{record.label[currentLanguage()]}</small>
                </span>
              </label>
            ))}
            <button type="button" className="s-btn danger" disabled={disabled} onClick={() => void remove()}>
              {t(!chosen.length ? "Запази всички като мои" : working ? "Премахване…" : "Премахни избраните")}
            </button>
          </>
        )}
        <Notice api={ctx.api} inline />
      </div>
    </Dialog>
  );
}
