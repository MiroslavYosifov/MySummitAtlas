"use client";

import { ArrowRight } from "lucide-react";
import { currentLanguage, t } from "../i18n";
import type { Context, Modal } from "../core/context";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { SpaceScene } from "./Flight";
import { journey } from "./mars";

/** What the person made on the way. Skipped parts are left out. */
export function Finale({ ctx, session }: { ctx: Context; session: string }) {
  const records = journey.records(ctx, session);
  const all = records.length === journey.stages.length;
  const { saving } = ctx.api;
  async function end(then?: () => void, message = "") {
    if (await ctx.api.store({ ...ctx.prefs, tutorial: { ...ctx.prefs.tutorial!, status: "done", step: undefined } }, message)) then?.();
  }
  const open = (modal: Modal) => () => ctx.open(modal);
  return (
    <Dialog fullscreen title={t("Мисията е изпълнена")} close={() => void end()}>
      <div className="tour-welcome">
        <SpaceScene arrived />
        <div className="tour-copy">
          <small>{journey.name}</small>
          <h1>{t("Мисията е изпълнена")}</h1>
          <p>
            {t(
              all
                ? "Премина през първата си пътека: започна с цел, организира знанията си, направи експеримент, записа откритията си и ги приложи в проект."
                : records.length
                  ? "Стигна до края на пътеката. Това са записите, които създаде по пътя."
                  : "Стигна до края на пътеката. Можеш да минеш през нея отново от Настройки.",
            )}
          </p>
          {records.length > 0 && (
            <nav className="tour-map" aria-label={t("Създадени записи")}>
              {records.map((record) => (
                <button key={record.id} type="button" disabled={saving} onClick={() => void end(record.open)}>
                  <small>{record.label[currentLanguage()]}</small>
                  <span>{record.name}</span>
                </button>
              ))}
            </nav>
          )}
          <p>
            {t("Сега е твой ред. По същия начин можеш да учиш език, да се готвиш за интервю или да направиш приложение. Започни от секцията, която ти е нужна.")}
          </p>
          <Notice api={ctx.api} inline />
          <div className="tour-actions">
            <button type="button" className="s-btn accent" data-start disabled={saving} onClick={() => void end(() => { ctx.go("learning"); ctx.addCourse(); })}>
              {t("Създай своя пътека")}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
            <button type="button" className="s-btn" disabled={saving} onClick={() => void end(() => ctx.go("home"), records.length ? t("Примерните записи остават при теб") : "")}>
              {t(records.length ? "Запази примерите и разгледай сайта" : "Разгледай сайта")}
            </button>
            {records.length > 0 && (
              <button type="button" className="s-link" disabled={saving} onClick={() => void end(open({ type: "tutorial" }))}>
                {t("Премахни примерните записи")}
              </button>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
