"use client";

import { useState } from "react";
import { currentLanguage, t } from "../i18n";
import type { Context } from "../core/context";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { SpaceScene } from "./Flight";
import { journey } from "./mars";
import { starting } from "./progress";

const later = "summit-tour-later";
function postponed() {
  try {
    return !!sessionStorage.getItem(later);
  } catch {
    return false;
  }
}

/** The first screen of a new account. */
export function Welcome({ ctx }: { ctx: Context }) {
  const [hidden, hide] = useState(postponed);
  if (hidden) return null;
  const language = currentLanguage();
  function remind() {
    try {
      sessionStorage.setItem(later, "1");
    } catch {}
    hide(true);
  }
  async function start() {
    const tutorial = starting(journey);
    if (!(await ctx.api.store({ ...ctx.prefs, tutorial }, ""))) return;
    const place = journey.steps[0].at({ ctx, page: "home", detail: "", session: tutorial.session! });
    ctx.go(place.page, place.detail);
  }
  const skip = () =>
    ctx.api.store(
      { ...ctx.prefs, tutorial: { ...ctx.prefs.tutorial!, status: "skipped" } },
      t("Можеш да започнеш мисията от Настройки"),
    );
  return (
    <Dialog fullscreen title={journey.name} close={remind}>
      <div className="tour-welcome">
        <SpaceScene />
        <div className="tour-copy">
          <small>{t("Мисия до Марс")}</small>
          <h1>{t("Добре дошъл в MySummitAtlas")}</h1>
          <p>
            {t("Представи си, че подготвяш мисия до Марс. Откъде би започнал? За 3–5 минути ще създадеш първата си пътека от цел до проект и ще видиш как частите на сайта работят заедно.")}
          </p>
          <ol>
            {journey.stages.map((stage) => (
              <li key={stage.section.en}>
                <b>{stage.section[language]}</b>
                <span>{stage.name[language]}</span>
              </li>
            ))}
          </ol>
          <p className="tour-aside">{t("Това е само примерен ред. По-късно можеш да започнеш от всяка секция.")}</p>
          <Notice api={ctx.api} inline />
          <div className="tour-actions">
            <button type="button" className="s-btn accent" data-start disabled={ctx.api.saving} onClick={() => void start()}>
              {t("Започни мисията")}
            </button>
            <button type="button" className="s-btn" disabled={ctx.api.saving} onClick={() => void skip()}>
              {t("Ще разгледам сам")}
            </button>
            <button type="button" className="s-link" disabled={ctx.api.saving} onClick={remind}>
              {t("Напомни ми по-късно")}
            </button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
