"use client";
import { useState, useRef, type ReactNode, type FormEvent } from "react";
import { Plus, X, Trash2, Check, CalendarDays } from "lucide-react";
import { Dialog, Choice } from "./ui";
import { Diagram } from "./Art";
import {
  areas,
  levels,
  states,
  stages,
  covers,
  code,
  type Task,
  type Plan,
  type Milestone,
  type Decision,
} from "./model";
export type Edit =
  | { type: "task"; value: Task; isNew: boolean }
  | { type: "milestone"; value: Milestone; isNew: boolean }
  | { type: "decision"; value: Decision; isNew: boolean }
  | { type: "project"; value: Pick<Plan, "name" | "summary">; isNew: false };
type Props = {
  edit: Edit;
  plan: Plan;
  save: (edit: Edit) => void;
  remove: (edit: Edit) => void;
  close: () => void;
};
function Name({
  label,
  value,
  update,
  max = 160,
}: {
  label: string;
  value: string;
  update: (val: string) => void;
  max?: number;
}) {
  return (
    <label className="field">
      {label}
      <input
        data-first
        required
        value={value}
        pattern=".*\S.*"
        title="Enter a title"
        maxLength={max}
        onChange={(e) => update(e.target.value)}
        placeholder={label}
      />
    </label>
  );
}
function Text({
  label,
  value,
  update,
  max = 1200,
  placeholder,
  rows = 3,
}: {
  label: string;
  value: string;
  update: (val: string) => void;
  max?: number;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <label className="field">
      {label}
      <textarea
        value={value}
        maxLength={max}
        rows={rows}
        onChange={(e) => update(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
function DateInput({
  value,
  update,
  label = "Due date",
}: {
  value: string;
  update: (s: string) => void;
  label?: string;
}) {
  return (
    <label className="field">
      {label}
      <span className="date-input">
        <input
          type="date"
          value={value}
          min="0001-01-01"
          max="9999-12-31"
          onChange={(e) => update(e.target.value)}
        />
        {value ? (
          <button
            type="button"
            className="icon-button"
            title="Clear date"
            aria-label="Clear date"
            onClick={() => update("")}
          >
            <X size={15} />
          </button>
        ) : (
          <CalendarDays size={16} />
        )}
      </span>
    </label>
  );
}
function TaskFields({ t, plan, patch }: { t: Task; plan: Plan; patch: (p: Partial<Task>) => void }) {
  const next = useRef<HTMLTextAreaElement>(null);
  const dec = plan.decisions.find((d) => d.id === t.decision);
  const updateStep = (i: number, values: Partial<Task["steps"][number]>) =>
    patch({ steps: t.steps.map((s, j) => (j === i ? { ...s, ...values } : s)) });
  const append = () => {
    patch({ steps: [...t.steps, { text: "", done: false }] });
    requestAnimationFrame(() => next.current?.focus());
  };
  const unfinished = t.steps.some((s) => !s.done && s.text.trim());
  return (
    <>
      <Name label="Task title" value={t.title} update={(title) => patch({ title })} />
      <Text
        label="Description"
        value={t.summary}
        update={(summary) => patch({ summary })}
        rows={2}
        placeholder="What should change?"
      />
      <div className="fields-row three">
        <Choice
          label="Status"
          value={t.status}
          change={(s) => patch({ status: s as Task["status"] })}
          options={stages}
        />
        <Choice
          label="Area"
          value={t.area}
          change={(s) => patch({ area: s as Task["area"] })}
          options={areas}
        />
        <Choice
          label="Priority"
          value={t.priority}
          change={(s) => patch({ priority: s as Task["priority"] })}
          options={levels}
        />
      </div>
      <div className="fields-row">
        <label className="field">
          Milestone
          <select value={t.milestone} onChange={(e) => patch({ milestone: Number(e.target.value) })}>
            <option value={0}>No milestone</option>
            {plan.milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        </label>
        <DateInput value={t.date} update={(date) => patch({ date })} />
      </div>
      <div className="checklist">
        <div className="between">
          <b>Checklist</b>
          <span>
            {t.steps.filter((s) => s.done).length} of {t.steps.length}
          </span>
        </div>
        {t.steps.map((s, i) => (
          <div className="step" key={i}>
            <input
              type="checkbox"
              checked={s.done}
              onChange={() => updateStep(i, { done: !s.done })}
              aria-label={"Complete item " + (i + 1)}
            />
            <textarea
              rows={1}
              ref={i === t.steps.length - 1 ? next : null}
              className={s.done ? "crossed" : ""}
              value={s.text}
              placeholder="Checklist item"
              aria-label={"Item " + (i + 1)}
              maxLength={500}
              onChange={(e) => updateStep(i, { text: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
                  e.preventDefault();
                  if (s.text.trim() && t.steps.length < 150) append();
                }
              }}
            />
            <button
              type="button"
              className="icon-button"
              aria-label={"Remove item " + (i + 1)}
              onClick={() => patch({ steps: t.steps.filter((_, j) => j !== i) })}
            >
              <X size={15} />
            </button>
          </div>
        ))}
        <button type="button" className="text-button" onClick={append} disabled={t.steps.length >= 150}>
          <Plus size={16} />
          Add item
        </button>
        {t.status === "Done" && unfinished && (
          <button
            type="button"
            className="text-button"
            onClick={() => patch({ steps: t.steps.map((s) => ({ ...s, done: true })) })}
          >
            <Check size={16} />
            Check all
          </button>
        )}
      </div>
      <Text
        label="Implementation notes"
        value={t.notes}
        update={(notes) => patch({ notes })}
        max={16000}
        placeholder="Add constraints, test cases or technical details…"
      />
      <label className="field">
        Linked decision
        <select value={t.decision} onChange={(e) => patch({ decision: Number(e.target.value) })}>
          <option value={0}>No linked decision</option>
          {plan.decisions.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
      </label>
      {dec && (
        <div className="inset">
          <b>{dec.state}</b> · {dec.summary || dec.title}
        </div>
      )}
      <Choice
        label="Card diagram"
        value={t.cover}
        change={(cover) => patch({ cover: cover as Task["cover"] })}
        options={covers}
      />
      {t.cover !== "None" && (
        <div className="preview-diagram">
          <Diagram cover={t.cover} />
        </div>
      )}
    </>
  );
}
export function Editor({ edit, plan, save, remove, close }: Props) {
  const [draft, setDraft] = useState<Edit>(edit);
  const [confirm, setConfirm] = useState<"discard" | "remove" | null>(null);
  const noun =
    edit.type === "project"
      ? "Project settings"
      : edit.type === "task" && !edit.isNew
        ? code(edit.value.id)
        : (edit.isNew ? "New " : "Edit ") + edit.type;
  const patch = (p: object) => setDraft({ ...draft, value: { ...draft.value, ...p } } as Edit);
  const cancel = () => {
    if (confirm) {
      setConfirm(null);
      return;
    }
    if (JSON.stringify(edit) !== JSON.stringify(draft)) setConfirm("discard");
    else close();
  };
  const deleting = confirm === "remove";
  function submit(e: FormEvent) {
    e.preventDefault();
    if (draft.type === "task") {
      save({
        ...draft,
        value: {
          ...draft.value,
          title: draft.value.title.trim(),
          steps: draft.value.steps.map((s) => ({ ...s, text: s.text.trim() })).filter((s) => s.text),
        },
      });
    } else if (draft.type === "project")
      save({ ...draft, value: { ...draft.value, name: draft.value.name.trim() } });
    else if (draft.type === "milestone")
      save({ ...draft, value: { ...draft.value, title: draft.value.title.trim() } });
    else save({ ...draft, value: { ...draft.value, title: draft.value.title.trim() } });
  }
  let fields: ReactNode;
  if (draft.type === "task") fields = <TaskFields t={draft.value} plan={plan} patch={patch} />;
  else if (draft.type === "project")
    fields = (
      <>
        <Name
          label="Project name"
          value={draft.value.name}
          update={(name) => patch({ name })}
          max={80}
        />
        <Text
          label="Project description"
          value={draft.value.summary}
          update={(summary) => patch({ summary })}
          max={250}
        />
      </>
    );
  else
    fields = (
      <>
        <Name
          label={draft.type === "decision" ? "Decision title" : "Milestone name"}
          value={draft.value.title}
          update={(title) => patch({ title })}
        />
        {draft.type === "decision" ? (
          <Choice
            label="Status"
            value={draft.value.state}
            options={states}
            change={(state) => patch({ state })}
          />
        ) : (
          <DateInput label="Target date" value={draft.value.date} update={(date) => patch({ date })} />
        )}
        <Text
          label={draft.type === "decision" ? "Summary" : "Goal"}
          value={draft.value.summary}
          update={(summary) => patch({ summary })}
        />
        {draft.type === "decision" && (
          <Text
            label="Rationale and trade-offs"
            value={draft.value.rationale}
            update={(rationale) => patch({ rationale })}
            rows={6}
            max={16000}
          />
        )}
      </>
    );
  return (
    <Dialog
      title={confirm ? (deleting ? "Delete " + edit.type + "?" : "Discard changes?") : noun}
      close={cancel}
      small={!!confirm || edit.type === "project"}
    >
      {confirm ? (
        <>
          <div className="dialog-content">
            <p>
              {deleting
                ? "“" +
                  ("title" in edit.value ? edit.value.title : "") +
                  "” will be removed." +
                  (edit.type === "milestone"
                    ? " Its tasks will move to No milestone."
                    : edit.type === "decision"
                      ? " Linked tasks will be kept."
                      : "")
                : "Your unsaved edits will be lost."}
            </p>
          </div>
          <div className="dialog-actions">
            <button className="button" onClick={cancel}>
              Keep editing
            </button>
            <button className="button danger" onClick={() => (deleting ? remove(edit) : close())}>
              {deleting ? "Delete " + edit.type : "Discard changes"}
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={submit}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              e.currentTarget.requestSubmit();
            }
          }}
        >
          <div className="dialog-content">{fields}</div>
          <div className="dialog-actions">
            {edit.type !== "project" && !edit.isNew && (
              <button
                type="button"
                className="icon-button delete"
                title={"Delete " + edit.type}
                aria-label={"Delete " + edit.type}
                onClick={() => setConfirm("remove")}
              >
                <Trash2 size={18} />
              </button>
            )}
            <button type="button" className="button" onClick={cancel}>
              Cancel
            </button>
            <button className="button primary">
              {edit.isNew ? "Create " + edit.type : "Save changes"}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
