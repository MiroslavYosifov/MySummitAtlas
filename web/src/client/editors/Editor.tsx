"use client";

import { useState, type FormEvent } from "react";
import { AppWindow, ListChecks, Trash2 } from "lucide-react";
import { type AppLink, type Course, type Project, type WorkTask, type Preferences, simID, simAppID, normalizeLink } from "@/shared/workspace/model";
import type { Modal, ExtraModal, Context } from "../core/context";
import { taskId, linked } from "@/shared/workspace/catalog";
import { t as uiText } from "../i18n";
import { useDraft } from "../recovery/useDraft";
import { removeLesson } from "@/shared/workspace/lessonTree";
import { plannerPath } from "@/shared/routes";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { ButtonIcon } from "../ui/ButtonIcon";
import { LinkList } from "../core/Connections";
import { AppFields } from "./AppFields";
import { CourseTopics, coursePanels } from "./CourseFields";
import { projectPanels } from "./ProjectFields";
import { PinChip, ResourceEditor, ToggleChip } from "../resources/ResourceEditor";
import { SettingsFields } from "./SettingsFields";
import { TaskFields } from "./TaskFields";

type Draft = AppLink | Course | Project | WorkTask | Preferences;

type Edits = Exclude<
  Modal,
  ExtraModal | { type: "planning" } | { type: "film" } | { type: "search" } | { type: "favorites" } | { type: "pins" }
>;

export function Editor({ ctx, modal: m }: { ctx: Context; modal: Edits }) {
  const initial =
    m.type === "settings"
      ? ctx.prefs
      : m.type === "task" && m.entry.project === simID && m.entry.id
        ? {
            ...m.entry,
            notes:
              ctx.api.data.snapshot.plan.tasks.find((t) => String(t.id) === m.entry.id)?.notes ?? "",
          }
        : m.entry;
  const [draft, setDraft] = useState<Draft>(initial);
  const removing = "removing" in m ? m.removing : undefined;
  const [confirm, ask] = useState<"remove" | "discard" | null>(removing ? "remove" : null);
  const [panel, setPanel] = useState<string | null>(null);
  const [issue, warn] = useState("");
  const { api, open } = ctx;
  const existing =
    "project" in draft ? !!draft.id : api.data.library.items.some((e) => e.id === draft.id);
  const verb = existing ? uiText("Редактирай ") : "";
  const noun = {
    app: uiText("приложение"),
    task: uiText("задача"),
    project: uiText("проект"),
    settings: uiText("профил"),
    course: uiText("учебна пътека"),
  }[m.type];
  const title =
    m.type === "settings"
      ? uiText("Настройки")
      : existing
        ? verb + noun
        : (
            {
              project: uiText("Нов проект"),
              app: uiText("Ново приложение"),
              task: uiText("Нова задача"),
              course: uiText("Нова учебна пътека"),
            } as Record<string, string>
          )[m.type];
  function patch(change: object) {
    setDraft({ ...draft, ...change } as Draft);
    warn("");
  }
  function close() {
    if (api.saving) return;
    if (confirm && !removing) {
      ask(null);
      return;
    }
    if (JSON.stringify(initial) !== JSON.stringify(draft)) ask("discard");
    else open(null);
  }
  const backup = useDraft(
    "project" in initial
      ? "task-" + initial.project + "-" + (initial.id || "new")
      : existing
        ? initial.id
        : "new-" + initial.kind,
    initial,
    draft,
    (v) => setDraft({ ...v, id: initial.id } as Draft),
    m.type === "settings",
  );
  function finish() {
    backup.clear();
    open(null);
  }
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (api.saving) return;
    if ("project" in draft) {
      if (!draft.title.trim()) {
        warn(uiText("Напиши заглавие за задачата."));
        return;
      }
      const plan = ctx.projects.find((p) => p.id === draft.project)?.planning;
      if (
        await api.saveTask({
          ...draft,
          title: draft.title.trim(),
          steps: draft.steps?.map((s) => ({ ...s, text: s.text.trim() })).filter((s) => s.text) ?? [],
          milestone: plan?.milestones.some((x) => x.id === draft.milestone) ? draft.milestone : 0,
          decision: plan?.decisions.some((x) => x.id === draft.decision) ? draft.decision : 0,
        })
      )
        finish();
      return;
    }
    if (draft.kind === "profile") {
      if (await api.store({ ...draft, name: draft.name.trim() })) finish();
      return;
    }
    if (!draft.name.trim()) {
      warn(uiText("Въведи име."));
      return;
    }
    const url = draft.id === simAppID ? plannerPath : normalizeLink(draft.url);
    if (url === null || (!url && draft.kind === "app")) {
      if (draft.kind !== "app") setPanel("links");
      warn(uiText("Въведи валиден HTTPS адрес."));
      return;
    }
    let record = { ...draft, name: draft.name.trim(), url };
    if (record.kind === "course") {
      let lessons = record.lessons.map(l => ({ ...l, name: l.name.trim() }));
      for (const lesson of lessons.slice().reverse()) {
        if (!lesson.name) lessons = removeLesson(lessons, lesson);
      }
      record = { ...record, lessons };
    }
    if (record.kind === "app" && draft.kind === "app" && url !== initialUrl(initial) && existing)
      record = { ...record, icon: "globe" };
    if (
      await api.store(
        record,
        existing
          ? uiText("Промените са запазени")
          : m.type === "app"
            ? uiText("Приложението е добавено")
            : m.type === "course"
              ? uiText("Пътеката е добавена")
              : uiText("Проектът е създаден"),
      )
    )
      finish();
  };
  function initialUrl(i: Draft) {
    return "url" in i ? i.url : "";
  }
  async function remove() {
    if (confirm === "discard") {
      finish();
      return;
    }
    const ok = "project" in draft ? await api.saveTask(draft, true) : await api.remove(draft.id);
    if (!ok) return;
    finish();
    if (removing === "leave") ctx.go(m.type === "course" ? "learning" : "engineering");
  }
  if (confirm)
    return (
      <Dialog
        title={confirm === "remove" ? uiText("Потвърди изтриването") : uiText("Отказ от промените")}
        close={close}
        compact
      >
        <div className="s-fields">
          <p>
            {confirm === "discard"
              ? uiText("Да отхвърля ли незапазените промени?")
              : uiText("Да изтрия ли „") +
                ("title" in draft ? draft.title : draft.name) +
                "“" +
                (m.type === "project"
                  ? uiText(" и всички задачи, етапи и решения към него")
                  : m.type === "course"
                    ? uiText(" и темите към нея")
                    : "") +
                "?" +
                (m.type === "course" ? " " + uiText("Можеш да я върнеш от Настройки → Кошче.") : "")}
          </p>
          <Notice inline api={api} />
        </div>
        <div className="s-modal-actions">
          <button className="s-btn" onClick={close}>
            {removing ? uiText("Отказ") : uiText("Назад")}
          </button>
          <button className="s-btn danger" disabled={api.saving} onClick={remove}>
            {confirm === "remove" ? uiText("Изтрий") : uiText("Отхвърли")}
          </button>
        </div>
      </Dialog>
    );
  if (!("project" in draft) && (draft.kind === "project" || draft.kind === "course")) {
    const course = draft.kind === "course";
    return (
      <Dialog custom title={title} close={close}>
        <ResourceEditor
          ctx={ctx}
          title={title}
          backup={backup.bar}
          start="name"
          name={{
            label: uiText("Име"),
            placeholder: course ? uiText("Напр. Линейна алгебра") : uiText("Напр. Game Editor"),
            maxLength: 120,
            value: draft.name,
            change: (name) => patch({ name }),
          }}
          text={{
            label: uiText("Бележки"),
            placeholder: course
              ? uiText("Цел и материали за преглед")
              : uiText("Цел, обхват и следващи стъпки"),
            maxLength: 8000,
            value: draft.details,
            change: (details) => patch({ details }),
          }}
          panel={panel}
          setPanel={setPanel}
          panels={
            draft.kind === "course"
              ? coursePanels({ item: draft, patch })
              : projectPanels({ ctx, item: draft, patch })
          }
          chips={
            <>
              <PinChip on={draft.pin} toggle={() => patch({ pin: !draft.pin })} />
              {draft.kind === "project" && existing && (
                <ToggleChip on={draft.archived} toggle={() => patch({ archived: !draft.archived })}>
                  {uiText("Архив")}
                </ToggleChip>
              )}
            </>
          }
          issue={issue}
          existing={existing}
          save={() => void submit()}
          close={close}
          remove={() => ask("remove")}
        >
          {draft.kind === "course" && (
            <div className="editor-fields">
              <CourseTopics item={draft} patch={patch} />
            </div>
          )}
        </ResourceEditor>
      </Dialog>
    );
  }
  const fields =
    "project" in draft ? (
      <TaskFields ctx={ctx} task={draft} existing={existing} patch={patch} />
    ) : draft.kind === "profile" ? (
      <SettingsFields ctx={ctx} draft={draft} patch={patch} />
    ) : draft.kind === "app" ? (
      <AppFields item={draft} patch={patch} />
    ) : null;
  return (
    <Dialog
      title={title}
      close={close}
      compact={m.type === "settings"}
      icon={m.type === "app" ? AppWindow : m.type === "task" ? ListChecks : undefined}
    >
      <form onSubmit={submit}>
        <div className="s-fields">
          {backup.bar}
          {fields}
          {existing &&
            ("project" in draft || draft.kind === "app") &&
            (() => {
              const id = "project" in draft ? taskId(draft) : draft.id;
              return JSON.stringify(initial) === JSON.stringify(draft) ? (
                <>
                  <button
                    type="button"
                    className="s-link"
                    onClick={() => ctx.open({ type: "connect", id })}
                  >
                    {uiText("Свържи записи")}
                  </button>
                  {linked(ctx.graph, id).length > 0 && (
                    <LinkList ctx={ctx} ids={linked(ctx.graph, id)} />
                  )}
                </>
              ) : null;
            })()}
        </div>
        {issue && (
          <div role="alert" className="s-error">
            {issue}
          </div>
        )}
        <Notice api={api} inline />
        <div className="s-modal-actions">
          {m.type === "settings" && (
            <button type="submit" form="summit-sign-out" className="s-btn" disabled={api.saving}>
              {uiText("Излизане от профила")}
            </button>
          )}
          {existing && m.type !== "settings" && draft.id !== simAppID && (
            <ButtonIcon
              label={uiText("Изтрий")}
              extra="s-delete"
              disabled={api.saving}
              click={() => ask("remove")}
            >
              <Trash2 size={17} />
            </ButtonIcon>
          )}
          <button className="s-btn" type="button" disabled={api.saving} onClick={close}>
            {uiText("Отказ")}
          </button>
          <button className="s-btn accent" disabled={api.saving}>
            {api.saving ? uiText("Запазване…") : existing ? uiText("Запази") : uiText("Добави")}
          </button>
        </div>
      </form>
      {m.type === "settings" && <form id="summit-sign-out" action="/auth/sign-out" method="post" />}
    </Dialog>
  );
}
