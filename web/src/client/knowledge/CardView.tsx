"use client";

import { FocusMenu } from "../workspace/Focus";
import { lazy, useState, Suspense } from "react";
import { ArrowLeft, PinOff, Pin, Pencil, Trash2, CalendarDays, Check, Copy, ExternalLink } from "lucide-react";
import { type Card, parent, labels, statuses } from "@/shared/workspace/catalog";
import { cardIcons } from "../ui/icons";
import { recordFacts } from "./quickRecord";
import { type Lesson } from "@/shared/workspace/model";
import { RecordTime } from "../ui/RecordTime";
import { displayDate } from "../workspace/dates";
import { keyFor, studyPath, type StudyLocation } from "../learning/lessons";
import { t as uiText } from "../i18n";
import { projectRecordOwner, projectRecordPath } from "../projects/recordLinks";
import { ButtonIcon } from "../ui/ButtonIcon";
import { LessonLink } from "../learning/Study";
import { visit } from "../workspace/navigation";
import { supportsStudio } from "../labs/paths";
import { StudioEntry } from "../labs/studio/StudioEntry";
import { Practice, QuestionActions } from "../learning/Questions";
import { Experiment } from "./Experiments";
import { Steps } from "../ui/Steps";
import { Connections } from "../ui/Connections";
import type { Context } from "../workspace/context";

const Notes = lazy(() => import("./Writing"));

type Ctx = { ctx: Context };

export function CardView({ ctx, c, study }: Ctx & { c: Card; study?: StudyLocation }) {
  const Icon = cardIcons[c.type];
  const [copied, mark] = useState(false);
  const note = c.type === "note";
  const topic = study?.lesson;
  const studyContext = study && topic ? { courseId: study.course.id, lessonId: topic.id } : undefined;
  const actions = (
    <div className="x-actions">
      {c.type === "goal" && <FocusMenu ctx={ctx} id={c.id} />}
      <ButtonIcon
        label={c.pin ? uiText("Откачи") : uiText("Закачи")}
        click={() => ctx.api.store({ ...c, pin: !c.pin })}
      >
        {c.pin ? <PinOff size={17} /> : <Pin size={17} />}
      </ButtonIcon>
      <button className="s-btn" onClick={() => ctx.open({ type: "record", entry: c, study: studyContext })}>
        <Pencil size={16} />
        {uiText("Редактирай")}
      </button>
      <ButtonIcon
        label={uiText("Изтрий · ") + c.name}
        extra="card-remove"
        disabled={ctx.api.saving}
        click={() => ctx.open({ type: "record", entry: c, confirmRemove: "detail", study: studyContext })}
      >
        <Trash2 size={17} />
      </ButtonIcon>
    </div>
  );
  const store = (steps: Lesson[]) =>
    ctx.api.store(
      {
        ...c,
        steps,
        ...(steps.length && ["goal", "plan", "exercise"].includes(c.type)
          ? { status: steps.every((x) => x.done) ? 2 : steps.some((x) => x.done) ? 1 : 0 }
          : {}),
      },
      "",
    );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(c.extra);
      mark(true);
      setTimeout(() => mark(false), 2000);
    } catch {
      ctx.api.setError(uiText("Избери командите и ги копирай с Ctrl+C."));
    }
  };
  return (
    <>
      <div className={"x-detail s-panel" + (note ? " note-document" : "")}>
        {studyContext && (
          <button
            type="button"
            className="s-link note-back"
            onClick={() => ctx.go("learning", studyPath(studyContext.courseId, studyContext.lessonId))}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {uiText("Към темата")}
          </button>
        )}
        {note ? (
          <header className="note-header">
            <div className="note-heading">
              <span className={"s-symbol " + c.tone}>
                <Icon aria-hidden="true" />
              </span>
              <h1>{c.name}</h1>
            </div>
            {actions}
          </header>
        ) : (
          <div className="x-line">
            <span className={"s-symbol " + c.tone}>
              <Icon />
            </span>
            {parent(c.type) === "labs" ? (
              <span className="u-muted">{uiText(labels[c.type][1])}</span>
            ) : (
              <button
                className="s-link"
                onClick={() => {
                  if (c.type === "doc" || c.type === "decision") {
                    const p = projectRecordOwner(c, ctx.projects, ctx.graph);
                    ctx.go("engineering", p ? projectRecordPath(p.id, c.type) : "");
                  } else ctx.go(parent(c.type), c.type);
                }}
              >
                {uiText(labels[c.type][0])}
              </button>
            )}
            {actions}
          </div>
        )}
        {!note && <h1>{c.name}</h1>}
        {note ? (
          <div className="note-metadata">
            <span>{uiText("Бележка")}</span>
            {c.date && (
              <span>
                <CalendarDays size={14} aria-hidden="true" />
                {displayDate(c.date)}
              </span>
            )}
            <LessonLink ctx={ctx} id={study && topic ? keyFor(study.course, topic) : undefined} />
          </div>
        ) : (
          <>
            <div className="x-meta">
              {statuses[c.type] && <span className="x-state">{uiText(statuses[c.type]![c.status])}</span>}
              {recordFacts(c).map((fact) => (
                <span key={fact}>{fact}</span>
              ))}
              {c.date && (
                <span>
                  <CalendarDays size={16} />
                  {displayDate(c.date)}
                </span>
              )}
            </div>
          </>
        )}
        {parent(c.type) === "knowledge" && <RecordTime createdAt={c.createdAt} updatedAt={c.updatedAt} />}
        {c.requires &&
          ctx.cards
            .filter((x) => x.id === c.requires)
            .map((x) => (
              <button key={x.id} className="s-link" onClick={() => visit(ctx, x)}>
                {uiText("Предходен етап ·")} {x.name}
              </button>
            ))}
        {["knowledge", "engineering"].includes(parent(c.type)) ? (
          <Suspense fallback={<p>{uiText("Зареждане…")}</p>}>
            <Notes ctx={ctx} c={c} />
          </Suspense>
        ) : (
          <>
            {c.type !== "exercise" && c.details && <p>{c.details}</p>}
            {c.type === "sheet" && c.extra ? (
              <div className="x-snippet">
                <button className="s-btn" onClick={copy}>
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? uiText("Копирано") : uiText("Копирай")}
                </button>
                <pre>{c.extra}</pre>
              </div>
            ) : (
              c.type !== "exercise" &&
              c.extra && (
                <>
                  <h3>
                    {c.type === "decision"
                      ? uiText("Решение и последствия")
                      : c.type === "doc"
                        ? uiText("Описание")
                        : c.type === "application"
                          ? uiText("Програма и изисквания")
                          : c.type === "goal"
                            ? uiText("Критерий за успех")
                            : uiText("Бележки")}
                  </h3>
                  <p>{c.extra}</p>
                </>
              )
            )}
          </>
        )}
        {c.url && (
          <a href={c.url} className="s-btn" target={ctx.prefs.external ? "_blank" : "_self"} rel="noreferrer">
            <ExternalLink size={16} />
            {uiText("Отвори ресурса")}
          </a>
        )}
        {supportsStudio(c) && <StudioEntry ctx={ctx} card={c} />}
        {c.type === "exercise" ? <Practice card={c} ctx={ctx} /> : supportsStudio(c) && <Experiment c={c} />}
        <Steps items={c.steps} disabled={ctx.api.saving} tone={c.tone} change={store} />
        {c.type === "exercise" && <QuestionActions ctx={ctx} card={c} />}
      </div>
      <Connections id={c.id} ctx={ctx} />
    </>
  );
}
