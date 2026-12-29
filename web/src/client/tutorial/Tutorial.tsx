"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { currentLanguage, t } from "../i18n";
import type { Context, Modal } from "../core/context";
import type { Page } from "../core/pages";
import { setPrefill } from "../core/tutorial";
import { effectiveGraph, saveLinks } from "../core/relations";
import { linked } from "@/shared/workspace/catalog";
import { Hint } from "./Hint";
import { Finale } from "./Finale";
import { Welcome } from "./Welcome";
import { journey } from "./mars";
import { available, finale, isAt, neighbor, sourceStep } from "./progress";
import type { Progress, Run, Step, Text } from "./types";

type Props = { ctx: Context; page: Page; detail: string; modal: Modal | null };
const say = (text: Text) => text[currentLanguage()];

/** Shows the part of the tutorial where the person is. Loaded only while it is running. */
export default function Tutorial(props: Props) {
  const progress = props.ctx.prefs.tutorial;
  if (progress?.status === "new") return props.modal ? null : <Welcome ctx={props.ctx} />;
  if (progress?.status !== "active" || !progress.session) return null;
  if (progress.step === finale) return props.modal ? null : <Finale ctx={props.ctx} session={progress.session} />;
  const step = journey.steps.find((s) => s.id === progress.step) ?? journey.steps[0];
  return <Guide key={step.id} {...props} progress={progress} session={progress.session} step={step} />;
}

function Guide({ ctx, page, detail, modal, progress, session, step }: Props & { progress: Progress; session: string; step: Step }) {
  const run: Run = { ctx, page, detail, session };
  const present = available(step, run);
  const done = present && !!step.done?.(run);
  // After going back the step stays open, although its record is already there.
  const [doneBefore] = useState(done);
  const [heard, hear] = useState(false);
  const [minimized, minimize] = useState(false);
  const [issue, warn] = useState<"save" | "prepare" | null>(null);
  const [preparing, prepare] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [attempt, retry] = useState(0);
  const place = step.at(run);
  const here = isAt(run, place);

  async function leave(next: Step | undefined, links = false) {
    if (leaving) return;
    setLeaving(true);
    warn(null);
    const list = links ? step.links?.(run) : undefined;
    const old = list ? linked(effectiveGraph(ctx), list.id) : [];
    const added = list?.to.filter((id) => !old.includes(id)) ?? [];
    const ok =
      (!added.length || (await saveLinks(ctx, list!.id, [...old, ...added]))) &&
      (await ctx.api.store({ ...ctx.prefs, tutorial: { ...progress, step: next?.id ?? finale } }, ""));
    setLeaving(false);
    if (!ok) return warn("save");
    if (!next) return;
    const to = next.at(run);
    if (page !== to.page || detail !== (to.detail ?? "")) ctx.go(to.page, to.detail);
  }
  const forward = (finished = true) => leave(neighbor(journey, step.id, 1, run), finished);
  const back = neighbor(journey, step.id, -1, run);
  const stop = () =>
    ctx.api.store({ ...ctx.prefs, tutorial: { ...progress, status: "paused" } }, t("Можеш да продължиш от Настройки"));

  // A saved record finishes the step once its form is closed.
  const { saving } = ctx.api;
  const ready = ((done && !doneBefore) || (heard && !!step.auto)) && !modal && !saving && !leaving && !issue;
  const finish = useEffectEvent(() => void forward());
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => finish(), 0);
    return () => clearTimeout(timer);
  }, [ready]);

  // The usual buttons open forms that are already filled in.
  const fill = useEffectEvent((m: Modal) => (present && step.prefill?.(m, run)) || m);
  useEffect(() => {
    setPrefill((m) => fill(m));
    return () => setPrefill(undefined);
  }, []);

  const receive = useEffectEvent((event: MessageEvent) => {
    const frame = document.querySelector<HTMLIFrameElement>('[data-tutorial-id="lab-simulation"]');
    if (frame && event.source === frame.contentWindow && event.data?.mission === step.event) hear(true);
  });
  useEffect(() => {
    if (!step.event) return;
    const listen = (event: MessageEvent) => receive(event);
    addEventListener("message", listen);
    return () => removeEventListener("message", listen);
  }, [step.event]);

  // The lab page adds an empty visualization first. Fill it as soon as it is there.
  const canPrepare = present && here && !!step.prepare?.when(run);
  const setUp = useEffectEvent(async () => {
    prepare(true);
    warn(null);
    try {
      await step.prepare!.run(run);
    } catch {
      warn("prepare");
    }
    prepare(false);
  });
  useEffect(() => {
    if (!canPrepare) return;
    const timer = setTimeout(() => void setUp(), 0);
    return () => clearTimeout(timer);
  }, [canPrepare, attempt]);

  const own = !!modal && "entry" in modal && !!step.creates && modal.entry.id === step.creates(run);
  const [dialog, setDialog] = useState<HTMLElement | null>(null);
  useEffect(() => {
    // The form is drawn after this component, and its window opens later still.
    const frame = requestAnimationFrame(() => setDialog(own ? document.querySelector<HTMLElement>("dialog[open]") : null));
    return () => cancelAnimationFrame(frame);
  }, [own]);
  if (modal && (!own || !dialog)) return null;

  const satisfied = step.event ? heard : step.done ? done : true;
  const link = (label: string, click: () => void) => (
    <button type="button" className="s-link" disabled={saving || leaving} onClick={click}>
      {label}
    </button>
  );
  const main = (label: string, click: () => void) => (
    <button type="button" className="s-btn accent" disabled={saving || leaving || preparing} onClick={click}>
      {label}
    </button>
  );
  const stage = journey.stages[step.stage];
  const text = typeof step.text === "function" ? step.text(run) : step.text;
  const index = journey.steps.indexOf(step);
  const source = present ? undefined : sourceStep(journey, step.id, run);
  const skip = link(t("Пропусни"), () => void forward(false));

  let body, actions;
  if (issue) {
    const again = issue === "save" ? () => void (satisfied ? forward() : warn(null)) : () => retry(attempt + 1);
    body = <p>{t(issue === "save" ? "Записът не успя. Нищо не е изгубено." : "Симулацията не се зареди.")}</p>;
    actions = <>{main(t("Опитай отново"), again)}{skip}</>;
  } else if (own) {
    body = <p>{step.form && say(step.form)}</p>;
    actions = null;
  } else if (!present) {
    body = <p>{t("Записът за тази стъпка липсва. Може да е пропуснат или изтрит.")}</p>;
    actions = <>{source && main(t("Създай го"), () => void leave(source))}{skip}</>;
  } else if (!here) {
    body = <p>{t("Разглеждаш друга част от сайта. Стъпката те чака.")}</p>;
    actions = <>{main(t("Върни ме"), () => ctx.go(place.page, place.detail))}{skip}</>;
  } else {
    body = (
      <>
        {text && <p>{say(text)}</p>}
        {step.examples && <ul>{step.examples.map((item) => <li key={item.en}>{say(item)}</li>)}</ul>}
        {preparing ? (
          <p role="status">{t("Подготвяме симулацията…")}</p>
        ) : (
          step.task && <p className="tour-task" data-done={satisfied && !!(step.event || step.done)}>{say(step.task)}</p>
        )}
      </>
    );
    actions = (
      <>
        {satisfied
          ? main(step.next ? say(step.next) : t("Напред"), () => void forward())
          : step.action && main(say(step.action.label), () => step.action!.run(run))}
        {back && link(t("Назад"), () => void leave(back))}
        {!satisfied && skip}
      </>
    );
  }
  const target = typeof step.target === "function" ? step.target(run) : step.target;
  return (
    <Hint
      target={own ? "form-save" : here && present ? target : undefined}
      dialog={own ? dialog : null}
      label={`${String(step.stage + 1).padStart(2, "0")} / ${String(journey.stages.length).padStart(2, "0")} · ${say(stage.section)}`}
      progress={index / journey.steps.length}
      title={say(step.title)}
      actions={actions}
      minimized={minimized}
      minimize={minimize}
      stop={() => void stop()}
    >
      {body}
    </Hint>
  );
}
