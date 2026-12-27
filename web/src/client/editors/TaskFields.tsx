"use client";

import { Plus, X, CalendarClock, NotebookPen } from "lucide-react";
import { areas, covers, levels, stages } from "@/shared/plan/model";
import { priorityBG, simID, stageBG, type WorkTask } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";
import { PickLesson } from "../learning/Study";
import { ButtonIcon } from "../ui/ButtonIcon";
import { FormSection, Label } from "../ui/fields";
import type { Context } from "../workspace/context";

export function TaskFields({
  ctx,
  task: t,
  existing,
  patch,
}: {
  ctx: Context;
  task: WorkTask;
  existing: boolean;
  patch: (change: object) => void;
}) {
  const plan = ctx.projects.find((p) => p.id === t.project)?.planning;
  const steps = t.steps || [];
  return (
    <>
      <Label title={uiText("Задача")}>
        <input
          data-start
          required
          maxLength={160}
          value={t.title}
          placeholder={uiText("Какво предстои?")}
          onChange={(e) => patch({ title: e.target.value })}
        />
      </Label>
      <div className="s-pair">
        <Label title={uiText("Проект")}>
          <select
            disabled={existing}
            value={t.project}
            onChange={(e) =>
              patch({
                project: e.target.value,
                depends: undefined,
                milestone: 0,
                decision: 0,
                area: t.area || (e.target.value === simID ? "Editor" : undefined),
              })
            }
          >
            {ctx.projects
              .filter((p) => !p.archived || p.id === t.project)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </Label>
        <Label title={uiText("Срок")}>
          <input
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            value={t.date}
            onChange={(e) => patch({ date: e.target.value })}
          />
        </Label>
      </div>
      <div className="s-pair">
        <Label title={uiText("Статус")}>
          <select value={t.status} onChange={(e) => patch({ status: e.target.value })}>
            {stages.map((s) => (
              <option value={s} key={s}>
                {uiText(stageBG[s])}
              </option>
            ))}
          </select>
        </Label>
        <Label title={uiText("Приоритет")}>
          <select value={t.priority} onChange={(e) => patch({ priority: e.target.value })}>
            {levels.map((l) => (
              <option value={l} key={l}>
                {uiText(priorityBG[l])}
              </option>
            ))}
          </select>
        </Label>
      </div>
      <Label title={uiText("Описание")}>
        <textarea
          rows={3}
          value={t.summary}
          maxLength={1200}
          onChange={(e) => patch({ summary: e.target.value })}
        />
      </Label>
      <div className="ep-checklist">
        <b>
          {uiText("Чеклист ·")} {steps.filter((s) => s.done).length}/{steps.length}
        </b>
        {steps.map((s, i) => (
          <div key={i}>
            <input
              type="checkbox"
              aria-label={uiText("Готова стъпка ") + (i + 1)}
              checked={s.done}
              onChange={(e) =>
                patch({
                  steps: steps.map((x, j) => (i === j ? { ...x, done: e.target.checked } : x)),
                })
              }
            />
            <input
              type="text"
              aria-label={uiText("Стъпка ") + (i + 1)}
              maxLength={500}
              value={s.text}
              placeholder={uiText("Опиши стъпката")}
              onChange={(e) =>
                patch({
                  steps: steps.map((x, j) => (i === j ? { ...x, text: e.target.value } : x)),
                })
              }
            />
            <ButtonIcon
              label={uiText("Премахни стъпка ") + (i + 1)}
              click={() => patch({ steps: steps.filter((_, j) => j !== i) })}
            >
              <X size={15} />
            </ButtonIcon>
          </div>
        ))}
        <button
          type="button"
          className="s-link"
          disabled={steps.length >= 150}
          onClick={() => patch({ steps: [...steps, { text: "", done: false }] })}
        >
          <Plus size={15} />
          {uiText("Добави стъпка")}
        </button>
      </div>
      <FormSection icon={CalendarClock} title={uiText("Повторение и зависимости")}>
        <div className="s-pair">
          <Label title={uiText("Повторение")}>
            <select
              value={t.repeat || ""}
              onChange={(e) => patch({ repeat: e.target.value || undefined })}
            >
              <option value="">{uiText("Еднократна")}</option>
              <option value="daily">{uiText("Всеки ден")}</option>
              <option value="weekly">{uiText("Всяка седмица")}</option>
              <option value="monthly">{uiText("Всеки месец")}</option>
            </select>
          </Label>
          <Label title={uiText("Изчаква")}>
            <select
              value={t.depends || ""}
              onChange={(e) => patch({ depends: e.target.value || undefined })}
            >
              <option value="">{uiText("Без зависимост")}</option>
              {ctx.tasks
                .filter((x) => x.project === t.project && x.id !== t.id && x.depends !== t.id)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title}
                  </option>
                ))}
            </select>
          </Label>
        </div>
        <PickLesson ctx={ctx} value={t.lessonRef} change={(lessonRef) => patch({ lessonRef })} />
        <div className="s-pair">
          <Label title={uiText("Етап")}>
            <select
              value={t.milestone || 0}
              onChange={(e) => patch({ milestone: Number(e.target.value) })}
            >
              <option value={0}>{uiText("Без етап")}</option>
              {plan?.milestones.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </Label>
          <Label title={uiText("Решение")}>
            <select
              value={t.decision || 0}
              onChange={(e) => patch({ decision: Number(e.target.value) })}
            >
              <option value={0}>{uiText("Без решение")}</option>
              {plan?.decisions.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </Label>
        </div>
      </FormSection>
      <FormSection icon={NotebookPen} title={uiText("Бележки, област и корица")}>
        <Label title={uiText("Бележки")}>
          <textarea
            rows={4}
            maxLength={16000}
            value={t.notes || ""}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </Label>
        <div className="s-pair">
          <Label title={uiText("Област")}>
            <select
              value={t.area || (t.project === simID ? "Editor" : "")}
              onChange={(e) => patch({ area: e.target.value || undefined })}
            >
              {t.project !== simID && <option value="">{uiText("Без област")}</option>}
              {areas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </Label>
          <Label title={uiText("Корица")}>
            <select value={t.cover || "None"} onChange={(e) => patch({ cover: e.target.value })}>
              {covers.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </Label>
        </div>
      </FormSection>
    </>
  );
}
