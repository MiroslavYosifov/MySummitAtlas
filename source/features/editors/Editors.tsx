"use client";
import { t as uiText, languageNames, languages, type Language } from "@/i18n";

import { plannerPath } from "@/domain/routes";
import { PickLesson } from "../learning/Study";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Check, Trash2, X, Plus, ExternalLink, Pin, Star } from "lucide-react";
import { levels, stages, areas, covers } from "@/domain/plan/model";
import {
  type AppLink,
  type Course,
  type WorkTask,
  type Project,
  type Modal,
  type Preferences,
  simID,
  simAppID,
  normalizeLink,
  stageBG,
  priorityBG,
  symbols,
  tones,
  idFor,
  groupNames,
  type Tone,
} from "@/domain/workspace/model";
import { Dialog, Notice, ButtonIcon, Sign, symbolsMap } from "../shared/parts";
import type { Context } from "../workspace/context";

type Draft = AppLink | Course | Project | WorkTask | Preferences;
import type { ExtraModal } from "@/domain/workspace/catalog";
import { linked, taskId } from "@/domain/workspace/catalog";
import { LinkList } from "../shared/Shared";
type Edits = Exclude<
  Modal,
  ExtraModal | { type: "planning" } | { type: "search" } | { type: "favorites" } | { type: "pins" }
>;
export function Label({ title, children }: { title: string; children: ReactNode }) {
  return (
    <label className="s-field">
      <span>{title}</span>
      {children}
    </label>
  );
}
export function CheckField({
  title,
  value,
  toggle,
}: {
  title: string;
  value: boolean;
  toggle: () => void;
}) {
  return (
    <label className="s-check-label">
      <input type="checkbox" checked={value} onChange={toggle} />
      {title}
    </label>
  );
}
const descriptions = ["Лилаво", "Зелено", "Оранжево", "Синьо", "Розово", "Сиво"];
export function Shade({ value, choose }: { value: Tone; choose: (v: Tone) => void }) {
  return (
    <div className="s-colors">
      {tones.map((tone, i) => (
        <button
          type="button"
          className={tone}
          key={tone}
          aria-label={uiText(descriptions[i])}
          title={uiText(descriptions[i])}
          aria-pressed={tone === value}
          onClick={() => choose(tone)}
        >
          {tone === value && <Check size={16} />}
        </button>
      ))}
    </div>
  );
}
import { Recovery } from "../recovery/Recovery";
import { useDraft } from "../recovery/useDraft";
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
  const [confirm, ask] = useState<"remove" | "discard" | null>(null);
  const [issue, warn] = useState("");
  const last = useRef<HTMLInputElement>(null);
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
    if (confirm) {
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
  const submit = async (e: FormEvent) => {
    e.preventDefault();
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
      warn(uiText("Въведи валиден HTTPS адрес."));
      return;
    }
    let record = { ...draft, name: draft.name.trim(), url };
    if (record.kind === "course")
      record = {
        ...record,
        lessons: record.lessons.map((l) => ({ ...l, name: l.name.trim() })).filter((l) => !!l.name),
      };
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
    if (ok) finish();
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
                "?"}
          </p>
          <Notice inline api={api} />
        </div>
        <div className="s-modal-actions">
          <button className="s-btn" onClick={close}>
            {uiText("Назад")}
          </button>
          <button className="s-btn danger" disabled={api.saving} onClick={remove}>
            {confirm === "remove" ? uiText("Изтрий") : uiText("Отхвърли")}
          </button>
        </div>
      </Dialog>
    );
  let fields: ReactNode;
  if ("project" in draft) {
    const t = draft;
    const plan = ctx.projects.find((p) => p.id === t.project)?.planning;
    const steps = t.steps || [];
    fields = (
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
        <Label title={uiText("Срок")}>
          <input
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            value={t.date}
            onChange={(e) => patch({ date: e.target.value })}
          />
        </Label>
        <Label title={uiText("Описание")}>
          <textarea
            rows={3}
            value={t.summary}
            maxLength={1200}
            onChange={(e) => patch({ summary: e.target.value })}
          />
        </Label>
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
        <div className="ep-checklist">
          <b>
            {uiText("Чеклист ·")}{" "}{steps.filter((s) => s.done).length}/{steps.length}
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
                  patch({ steps: steps.map((x, j) => (i === j ? { ...x, text: e.target.value } : x)) })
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
      </>
    );
  } else if (draft.kind === "profile") {
    fields = (
      <>
        <Label title={uiText("Как да се обръщам към теб")}>
          <input
            data-start
            maxLength={40}
            placeholder={uiText("Име")}
            value={draft.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </Label>
        <Label title={uiText("Език")}>
          <select value={draft.language || "bg"} onChange={(e) => patch({ language: e.target.value as Language })}>
            {languages.map((language) => <option key={language} value={language}>{languageNames[language]}</option>)}
          </select>
        </Label>
        <CheckField
          title={uiText("Отваряй външните приложения в нов раздел")}
          value={draft.external}
          toggle={() => patch({ external: !draft.external })}
        />
        <Label title={uiText("Начален екран")}>
          <select
            value={ctx.boards.some((b) => b.id === draft.start) ? draft.start : ""}
            onChange={(e) => patch({ start: e.target.value })}
          >
            <option value="">{uiText("Начало")}</option>
            {ctx.boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </Label>
        <div>
          <b>{uiText("Основен цвят")}</b>
          <Shade value={draft.accent || "violet"} choose={(accent) => patch({ accent })} />
        </div>
        <CheckField
          title={uiText("Компактен изглед")}
          value={!!draft.compact}
          toggle={() => patch({ compact: !draft.compact })}
        />
        <CheckField
          title={uiText("Скрий поздрава и панорамата")}
          value={!!draft.hideHero}
          toggle={() => patch({ hideHero: !draft.hideHero })}
        />
        <div className="s-tip">
          {uiText("Проектите, приложенията и учебният прогрес са свързани с твоя акаунт. Всеки проект в Engineering има свои задачи, етапи и решения.")}
        </div>
        <Label title={uiText("Тема на интерфейса")}>
          <select value={draft.theme || "auto"} onChange={(e) => patch({ theme: e.target.value })}>
            <option value="auto">{uiText("Според устройството")}</option>
            <option value="light">{uiText("Светла")}</option>
            <option value="dark">{uiText("Тъмна")}</option>
          </select>
        </Label>
        <Recovery ctx={ctx} />
      </>
    );
  } else {
    const item = draft;
    fields = (
      <>
        <Label title={uiText("Име")}>
          <input
            data-start
            required
            maxLength={120}
            value={item.name}
            placeholder={
              item.kind === "app"
                ? uiText("Напр. Hardware Lab")
                : item.kind === "course"
                  ? uiText("Напр. Линейна алгебра")
                  : uiText("Напр. Game Editor")
            }
            onChange={(e) => patch({ name: e.target.value })}
          />
        </Label>
        {item.id !== simAppID && (
          <Label title={item.kind === "app" ? uiText("Адрес на приложението") : uiText("Връзка към ресурс (по избор)")}>
            <input
              maxLength={2500}
              type="text"
              inputMode="url"
              required={item.kind === "app"}
              placeholder="https://"
              value={item.url}
              onChange={(e) => patch({ url: e.target.value })}
            />
          </Label>
        )}
        {item.kind === "app" ? (
          <>
            <Label title={uiText("Група")}>
              <select
                value={
                  item.group.startsWith("category-")
                    ? "Други"
                    : item.group
                }
                onChange={(e) => patch({ group: e.target.value })}
              >
                {groupNames.map((g) => (
                  <option key={g} value={g}>{uiText(g)}</option>
                ))}
              </select>
            </Label>
            {item.id !== simAppID && (
              <Label title={uiText("Икона или инициали")}>
                <input
                  maxLength={8}
                  placeholder="⚡"
                  value={item.glyph || ""}
                  onChange={(e) => patch({ glyph: e.target.value })}
                />
              </Label>
            )}
            {item.icon === "globe" && <Shade value={item.tone} choose={(tone) => patch({ tone })} />}
            <CheckField
              title={uiText("Покажи в любими приложения")}
              value={item.star}
              toggle={() => patch({ star: !item.star })}
            />
          </>
        ) : (
          <>
            {item.kind === "project" && (
              <Label title={uiText("Зависи от проект")}>
                <select
                  value={item.requires || ""}
                  onChange={(e) => patch({ requires: e.target.value || undefined })}
                >
                  <option value="">{uiText("Без зависимост")}</option>
                  {ctx.projects
                    .filter((x) => x.id !== item.id && x.requires !== item.id)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                </select>
              </Label>
            )}
            {item.kind === "project" ? (
              <Label title={uiText("Краен срок")}>
                <input
                  type="date"
                  value={item.date}
                  min="0001-01-01"
                  max="9999-12-31"
                  onChange={(e) => patch({ date: e.target.value })}
                />
              </Label>
            ) : (
              <div className="s-pick">
                {symbols.map((k) => {
                  const Icon = symbolsMap[k];
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-label={k}
                      className={k === item.symbol ? "on" : ""}
                      onClick={() => patch({ symbol: k })}
                    >
                      <Icon size={19} />
                    </button>
                  );
                })}
              </div>
            )}
            <Shade value={item.tone} choose={(tone) => patch({ tone })} />
            <Label title={uiText("Бележки")}>
              <textarea
                rows={3}
                value={item.details}
                placeholder={
                  item.kind === "course"
                    ? uiText("Цел и материали за преглед")
                    : uiText("Цел, обхват и следващи стъпки")
                }
                maxLength={8000}
                onChange={(e) => patch({ details: e.target.value })}
              />
            </Label>
            {item.kind === "course" && (
              <div className="s-steps">
                <b>{uiText("Теми")}</b>
                {item.lessons.map((l, i) => (
                  <div className="s-step" key={l.id}>
                    <input
                      type="checkbox"
                      aria-label={uiText("Разгледана тема ") + (i + 1)}
                      checked={l.done}
                      onChange={() =>
                        patch({
                          lessons: item.lessons.map((x) =>
                            x.id === l.id ? { ...l, done: !l.done } : x,
                          ),
                        })
                      }
                    />
                    <input
                      ref={i === item.lessons.length - 1 ? last : null}
                      value={l.name}
                      aria-label={uiText("Тема ") + (i + 1)}
                      maxLength={250}
                      placeholder={uiText("Заглавие на темата")}
                      onChange={(e) =>
                        patch({
                          lessons: item.lessons.map((x) =>
                            x.id === l.id ? { ...x, name: e.target.value } : x,
                          ),
                        })
                      }
                    />
                    <ButtonIcon
                      label={uiText("Изтрий тема ") + (i + 1)}
                      click={() => patch({ lessons: item.lessons.filter((x) => x.id !== l.id) })}
                    >
                      <X size={16} />
                    </ButtonIcon>
                  </div>
                ))}
                <button
                  type="button"
                  className="s-link"
                  disabled={item.lessons.length >= 500}
                  onClick={() => {
                    patch({
                      lessons: [...item.lessons, { id: idFor("topic"), name: "", done: false }],
                    });
                    requestAnimationFrame(() => last.current?.focus());
                  }}
                >
                  <Plus size={16} />
                  {uiText("Добави тема")}
                </button>
              </div>
            )}
            <CheckField
              title={uiText("Закачи в страничното меню")}
              value={item.pin}
              toggle={() => patch({ pin: !item.pin })}
            />
            {existing && item.kind === "project" && (
              <CheckField
                title={uiText("Архивирай проекта")}
                value={item.archived}
                toggle={() => patch({ archived: !item.archived })}
              />
            )}
          </>
        )}
      </>
    );
  }
  return (
    <Dialog title={title} close={close} compact={m.type === "settings"}>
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
export function PickList({ ctx, pins = false }: { ctx: Context; pins?: boolean }) {
  const items = pins ? [...ctx.projects, ...ctx.courses, ...ctx.cards, ...ctx.boards] : ctx.apps;
  const close = () => ctx.open(null);
  return (
    <Dialog title={pins ? uiText("Закачени връзки") : uiText("Любими приложения")} close={close} compact>
      <div className="s-choices">
        {items.map((it) => {
          const chosen = it.kind === "app" ? it.star : it.pin;
          const Icon = it.kind === "app" ? Star : Pin;
          return (
            <button
              key={it.id}
              aria-pressed={chosen}
              disabled={ctx.api.saving}
              onClick={() =>
                ctx.api.store(
                  it.kind === "app"
                    ? { ...it, star: !chosen }
                    : it.id === simID
                      ? { ...ctx.prefs, simPin: !chosen }
                      : { ...it, pin: !chosen },
                  "",
                )
              }
            >
              <Sign item={it} />
              <span>{it.name}</span>
              <Icon
                className={chosen ? (pins ? "pinned" : "gold") : ""}
                fill={chosen ? "currentColor" : "none"}
                size={18}
              />
            </button>
          );
        })}
      </div>
      <Notice inline api={ctx.api} />
      <div className="s-modal-actions">
        {!pins && (
          <button className="s-link" style={{ marginRight: "auto" }} onClick={ctx.addApp}>
            <Plus size={16} />
            {uiText("Ново приложение")}
          </button>
        )}
        <button className="s-btn accent" onClick={close}>
          {uiText("Готово")}
        </button>
      </div>
    </Dialog>
  );
}
