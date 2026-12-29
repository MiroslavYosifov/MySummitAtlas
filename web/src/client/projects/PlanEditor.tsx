"use client";

import { useState, type FormEvent } from "react";
import { Flag, GitFork, Trash2 } from "lucide-react";
import type { Modal, Context } from "../core/context";
import { getPlanning, dropItem, saveItem } from "@/shared/domain/planning";
import { type Decision, type Milestone, states } from "@/shared/plan/model";
import { useDraft } from "../recovery/useDraft";
import { t as uiText } from "../i18n";
import { commit } from "./savePlanning";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { ResourceEditor } from "../resources/ResourceEditor";

type PlanModal = Extract<Modal, { type: "planning" }>;

export function PlanEditor({ ctx, modal }: { ctx: Context; modal: PlanModal }) {
  const { kind, project: p, id } = modal,
    plan = getPlanning(p);
  const ms = plan.milestones.find((x) => x.id === id),
    d = plan.decisions.find((x) => x.id === id);
  const initial =
    kind === "title"
      ? { title: p.name, summary: p.details, date: "", state: "Open" as const, rationale: "" }
      : {
          title: "",
          summary: "",
          date: "",
          state: "Open" as Decision["state"],
          rationale: "",
          ...(kind === "decision" ? d : ms),
        };
  const [v, set] = useState(initial),
    [ask, confirm] = useState<"delete" | "discard" | null>(null);
  const backup = useDraft(p.id + "-" + kind + "-" + (id || "new"), initial, v, set);
  const { api } = ctx;
  const title =
    kind === "title"
      ? uiText("Редактирай проекта")
      : kind === "decision"
        ? id
          ? uiText("Редактирай решение")
          : uiText("Ново решение")
        : id
          ? uiText("Редактирай етап")
          : uiText("Нов етап");
  function close() {
    if (api.saving) return;
    if (ask) confirm(null);
    else if (JSON.stringify(v) !== JSON.stringify(initial)) confirm("discard");
    else ctx.open(null);
  }
  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (api.saving) return;
    if (ask === "discard") {
      backup.clear();
      ctx.open(null);
      return;
    }
    const value = { title: v.title.trim(), summary: v.summary };
    if (!value.title && !ask) return;
    if (kind === "title") {
      if (
        await api.savePlan({ ...api.data.snapshot.plan, name: value.title, summary: value.summary })
      ) {
        backup.clear();
        ctx.open(null);
      }
      return;
    }
    const item: Decision | Milestone =
      kind === "decision"
        ? { ...value, id: id ?? plan.nextDecision, state: v.state, rationale: v.rationale }
        : { ...value, id: id ?? plan.nextMilestone, date: v.date };
    const next = ask === "delete" ? dropItem(plan, kind, item.id) : saveItem(plan, item);
    if (await commit(ctx, p, next)) {
      backup.clear();
      if (kind === "decision")
        ctx.go("engineering", p.id + "~decisions" + (ask ? "" : "~" + item.id), true);
      else ctx.open(null);
    }
  }
  if (kind === "title" && !ask)
    return (
      <Dialog custom title={title} close={close}>
        <ResourceEditor
          ctx={ctx}
          title={title}
          backup={backup.bar}
          start="name"
          name={{
            label: uiText("Заглавие"),
            maxLength: 160,
            value: v.title,
            change: (title) => set({ ...v, title }),
          }}
          text={{
            label: uiText("Описание"),
            maxLength: 1200,
            value: v.summary,
            change: (summary) => set({ ...v, summary }),
          }}
          panels={[]}
          panel={null}
          setPanel={() => {}}
          issue=""
          existing
          save={() => void submit()}
          close={close}
        />
      </Dialog>
    );
  return (
    <Dialog
      icon={ask ? undefined : kind === "milestone" ? Flag : GitFork}
      title={ask === "delete" ? uiText("Потвърди изтриването") : ask ? uiText("Незапазени промени") : title}
      close={close}
    >
      <form onSubmit={submit}>
        <div className="s-fields">
          {ask ? (
            <p>
              {ask === "discard"
                ? uiText("Да отхвърля ли промените?")
                : uiText("Да изтрия ли „") + v.title + uiText("“? Свързаните задачи ще останат в проекта.")}
            </p>
          ) : (
            <>
              {backup.bar}
              <label className="s-field">
                <span>{uiText("Заглавие")}</span>
                <input
                  data-start
                  required
                  maxLength={160}
                  value={v.title}
                  onChange={(e) => set({ ...v, title: e.target.value })}
                />
              </label>
              {kind === "milestone" && (
                <label className="s-field">
                  <span>{uiText("Целева дата")}</span>
                  <input
                    type="date"
                    min="0001-01-01"
                    max="9999-12-31"
                    value={v.date}
                    onChange={(e) => set({ ...v, date: e.target.value })}
                  />
                </label>
              )}
              {kind === "decision" && (
                <label className="s-field">
                  <span>{uiText("Статус")}</span>
                  <select
                    value={v.state}
                    onChange={(e) => set({ ...v, state: e.target.value as Decision["state"] })}
                  >
                    {states.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="s-field">
                <span>{uiText("Описание")}</span>
                <textarea
                  rows={3}
                  maxLength={1200}
                  value={v.summary}
                  onChange={(e) => set({ ...v, summary: e.target.value })}
                />
              </label>
              {kind === "decision" && (
                <label className="s-field">
                  <span>{uiText("Мотиви и компромиси")}</span>
                  <textarea
                    rows={6}
                    maxLength={16000}
                    value={v.rationale}
                    onChange={(e) => set({ ...v, rationale: e.target.value })}
                  />
                </label>
              )}
            </>
          )}
          <Notice api={api} inline />
        </div>
        <div className="s-modal-actions">
          {!!id && !ask && (
            <button
              className="s-ib s-delete"
              type="button"
              aria-label={uiText("Изтрий")}
              disabled={api.saving}
              onClick={() => confirm("delete")}
            >
              <Trash2 size={17} />
            </button>
          )}
          <button type="button" className="s-btn" onClick={close} disabled={api.saving}>
            {ask ? uiText("Назад") : uiText("Отказ")}
          </button>
          <button
            className={"s-btn " + (ask ? "danger" : "accent")}
            disabled={api.saving || (!ask && !v.title.trim())}
          >
            {ask === "delete" ? uiText("Изтрий") : ask ? uiText("Отхвърли") : uiText("Запази")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
