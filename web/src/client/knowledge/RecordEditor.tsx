"use client";

import { lazy, useState, Suspense } from "react";
import type { Context } from "../workspace/context";
import {
  type Extra,
  labels,
  questionTextSize,
  questionTextLimit,
  parent,
  statuses,
} from "@/shared/workspace/catalog";
import { useDraft } from "../recovery/useDraft";
import { t as uiText } from "../i18n";
import { groupNames, normalizeLink } from "@/shared/workspace/model";
import { clean, StepFields } from "../ui/StepFields";
import { projectRecordOwner, projectRecordPath } from "../projects/recordLinks";
import { visit } from "../workspace/navigation";
import { looseTopic } from "@/shared/labs/labTree";
import { topicPath, activityTab } from "../labs/paths";
import { Form } from "../ui/RecordForm";
import { Label, Shade, CheckField } from "../ui/fields";
import { Builder } from "../labs/exercises/Builder";
import { PickLesson } from "../learning/Study";
import { studyPath } from "../learning/lessons";

const BlockEditor = lazy(() => import("./BlockEditor").then((m) => ({ default: m.BlockEditor })));
const Writer = lazy(() => import("./Writing").then((m) => ({ default: m.Writer })));

export function RecordEditor({
  ctx,
  entry,
  confirmRemove,
  generate,
  study,
}: {
  ctx: Context;
  entry: Extra;
  confirmRemove?: boolean;
  generate?: boolean;
  study?: { courseId: string; lessonId: string };
}) {
  const [blockField, showBlocks] = useState<"details" | "extra" | null>(null);
  const [v, set] = useState(entry),
    [issue, warn] = useState("");
  const patch = (p: object) => {
    set({ ...v, ...p } as Extra);
    warn("");
  };
  const existing = ctx.api.data.library.items.some((e) => e.id === entry.id);
  const backup = useDraft(
    existing
      ? entry.id
      : "new-" +
          (entry.kind === "card"
            ? entry.type +
              (entry.topicId ? "-" + entry.topicId : "") +
              (entry.projectId ? "-" + entry.projectId : "") +
              (study ? `-${study.courseId}:${study.lessonId}` : "")
            : entry.kind),
    entry,
    v,
    (x) => set({ ...x, id: entry.id }),
  );
  const title = existing
    ? uiText("Редактирай · ") + entry.name
    : v.kind === "category"
      ? uiText("Нова категория")
      : v.kind === "board"
        ? uiText("Ново табло")
        : uiText(labels[v.type][2]);
  async function save() {
    const name = v.name.trim();
    if (!name) {
      warn(uiText("Въведи име."));
      return;
    }
    if (
      v.kind === "category" &&
      [
        ...groupNames,
        "Всички",
        "Любими",
        ...groupNames.map(uiText),
        uiText("Всички"),
        uiText("Любими"),
        ...ctx.categories.filter((e) => e.id !== v.id).map((e) => e.name),
      ].some((x) => x.toLowerCase() === name.toLowerCase())
    ) {
      warn(uiText("Вече има категория с това име."));
      return;
    }
    let record: Extra = { ...v, name };
    if (v.kind === "card") {
      const url = normalizeLink(v.url);
      if (url === null || (!url && v.type === "resource")) {
        warn(uiText("Въведи валиден HTTPS адрес."));
        return;
      }
      if (v.type === "exercise" && v.moreQuestions?.length) {
        if (!v.details.trim() || v.moreQuestions.some((q) => !q.question.trim()))
          return warn(uiText("Попълни всеки въпрос или премахни празните полета."));
        if (questionTextSize(v.moreQuestions) > questionTextLimit)
          return warn(uiText("Текстът е прекалено дълъг. Раздели въпросите в две упражнения."));
      }
      const steps = clean(v.steps);
      record = { ...v, name, url, steps };
      if (v.type === "decision" || v.type === "doc") {
        const project = projectRecordOwner(v, ctx.projects, ctx.graph);
        if (!project) return warn(uiText("Избери проект."));
        record.projectId = project.id;
      }
      if (parent(v.type) === "labs") {
        const topic = ctx.labs.topicOf(v);
        if (!topic) {
          warn(uiText("Избери съществуваща тема в Labs."));
          return;
        }
        record.topicId = topic.id;
      }
      if (steps.length && ["goal", "plan", "exercise"].includes(v.type))
        record.status = steps.every((x) => x.done) ? 2 : steps.some((x) => x.done) ? 1 : 0;
    }
    if (await ctx.api.store(record, existing ? uiText("Промените са запазени") : uiText("Добавено"))) {
      backup.clear();
      if (study) ctx.go("learning", studyPath(study.courseId, study.lessonId, record.id));
      else if (record.kind === "card" && record.type === "exercise" && record.topicId)
        ctx.go("labs", topicPath(record.topicId, "exercise"));
      else visit(ctx, record);
    }
  }
  const remove = async () => {
    if (await ctx.api.remove(entry.id)) {
      backup.clear();
      if (study) return ctx.go("learning", studyPath(study.courseId, study.lessonId));
      if (entry.kind === "card" && parent(entry.type) === "labs") {
        const t = ctx.labs.topicOf(entry);
        if (
          t?.id === looseTopic &&
          ctx.labs.items(t.id).length === 1 &&
          !ctx.api.data.library.items.some((e) => e.id === t.id)
        ) {
          const lab = ctx.labs.labOf(t);
          return ctx.go(
            "labs",
            lab &&
              (ctx.labs.children(lab.id).length > 1 ||
                ctx.api.data.library.items.some((e) => e.id === lab.id))
              ? lab.id
              : "",
          );
        }
        if (confirmRemove) return ctx.open(null);
        return ctx.go("labs", t ? topicPath(t.id, activityTab(entry)) : "");
      }
      if (confirmRemove) return ctx.open(null);
      if (entry.kind === "card" && (entry.type === "decision" || entry.type === "doc")) {
        const project = projectRecordOwner(entry, ctx.projects, ctx.graph);
        return ctx.go("engineering", project ? projectRecordPath(project.id, entry.type) : "");
      }
      ctx.go(
        entry.kind === "category"
          ? "categories"
          : entry.kind === "board"
            ? "boards"
            : parent(entry.type),
        entry.kind === "card" ? entry.type : "",
      );
    }
  };
  const c = v.kind === "card" ? v : null;
  const state = c ? statuses[c.type] : undefined;
  const second =
    c &&
    (
      {
        decision: uiText("Решение и последствия"),
        doc: uiText("Съдържание"),
        book: uiText("Бележки"),
        sheet: uiText("Команди и примери"),

        application: uiText("Програма и изисквания"),
        plan: uiText("Бележки"),
        goal: uiText("Критерий за успех"),
      } as Partial<Record<string, string>>
    )[c.type];
  const topicPicker = c && parent(c.type) === "labs" && (
    <Label title={uiText("Лаб и тема")}>
      <select
        required
        value={ctx.labs.topicOf(c)?.id || ""}
        onChange={(e) => {
          const t = ctx.labs.byTopic.get(e.target.value);
          patch({ topicId: e.target.value, lessonRef: t?.lessonRef || c.lessonRef });
        }}
      >
        {!ctx.labs.topicOf(c) && <option value="">{uiText("Избери тема")}</option>}
        {ctx.labs.labs.map((l) =>
          ctx.labs.children(l.id).length ? (
            <optgroup key={l.id} label={l.name}>
              {ctx.labs.children(l.id).map((t) => (
                <option key={t.id} value={t.id}>
                  {l.name} / {t.name}
                </option>
              ))}
            </optgroup>
          ) : null,
        )}
      </select>
    </Label>
  );
  const tagField = c && (
    <Label title={uiText("Етикети · раздели със запетая")}>
      <input
        defaultValue={c.tags?.join(", ")}
        maxLength={600}
        onChange={(e) =>
          patch({
            tags: Array.from(
              new Set(
                e.target.value
                  .split(",")
                  .map((x) => x.trim().slice(0, 40))
                  .filter(Boolean),
              ),
            ).slice(0, 16),
          })
        }
      />
    </Label>
  );
  const extras = (
    <>
      {c && (
        <>
          {["labs", "knowledge"].includes(parent(c.type)) && (
            <PickLesson ctx={ctx} value={c.lessonRef} change={(lessonRef) => patch({ lessonRef })} />
          )}
          {parent(c.type) === "personal" && (
            <Label title={uiText("Предходна цел или етап")}>
              <select
                value={c.requires || ""}
                onChange={(e) => patch({ requires: e.target.value || undefined })}
              >
                <option value="">{uiText("Без зависимост")}</option>
                {ctx.cards
                  .filter((x) => x.id !== c.id && parent(x.type) === "personal" && x.requires !== c.id)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </select>
            </Label>
          )}
          <Label
            title={c.type === "resource" ? uiText("Адрес на ресурса") : uiText("Връзка (по избор)")}
          >
            <input
              inputMode="url"
              required={c.type === "resource"}
              maxLength={2500}
              value={c.url}
              placeholder="https://"
              onChange={(e) => patch({ url: e.target.value })}
            />
          </Label>
          {c.steps.length > 0 && ["goal", "plan", "exercise"].includes(c.type) && (
            <p className="x-muted">{uiText("Статусът се определя от отметките по стъпките.")}</p>
          )}
          {(parent(c.type) === "personal" || c.type === "exercise" || c.type === "book") && (
            <StepFields items={c.steps} update={(steps) => patch({ steps })} />
          )}
        </>
      )}
      <Shade value={v.tone} choose={(tone) => patch({ tone })} />
      {v.kind !== "category" && (
        <CheckField
          title={uiText("Закачи в страничното меню")}
          value={v.pin}
          toggle={() => patch({ pin: !v.pin })}
        />
      )}
    </>
  );
  const markdownField = (field: "details" | "extra") => c && (
    <Suspense>
      <button type="button" className="s-btn" onClick={() => showBlocks(field)}>
        {uiText("Блокове, шаблони и AI")}
      </button>
      <Writer value={c[field]} change={(text) => patch({ [field]: text })} ctx={ctx} />
    </Suspense>
  );
  if (blockField && c)
    return (
      <Suspense fallback={<p>{uiText("Зареждане…")}</p>}>
        <BlockEditor
          ctx={ctx}
          original={c[blockField]}
          name={c.name || second || uiText("Бележка")}
          draftKey={["blocks", blockField, existing ? c.id : "new-" + c.type, study?.courseId, study?.lessonId].filter(Boolean).join("-")}
          close={() => showBlocks(null)}
          commit={async (text) => {
            patch({ [blockField]: text });
            showBlocks(null);
            return true;
          }}
        />
      </Suspense>
    );
  if (c?.type === "exercise" && !confirmRemove)
    return (
      <Builder
        ctx={ctx}
        card={c}
        patch={patch}
        generate={generate}
        topicPicker={topicPicker}
        extras={
          <>
            {tagField}
            <details>
              <summary>{uiText("Настройки")}</summary>
              <div className="ex-stack">{extras}</div>
            </details>
          </>
        }
        backup={backup.bar}
        issue={issue}
        existing={existing}
        save={save}
        remove={remove}
        discard={backup.clear}
        dirty={JSON.stringify(v) !== JSON.stringify(entry)}
      />
    );
  return (
    <Form
      ctx={ctx}
      title={title}
      existing={existing}
      confirmRemove={confirmRemove}
      discard={backup.clear}
      dirty={JSON.stringify(v) !== JSON.stringify(entry)}
      save={save}
      remove={remove}
      info={
        uiText("Да изтрия ли „") +
        entry.name +
        "“" +
        (v.kind === "board"
          ? uiText(" и уиджетите към него?")
          : v.kind === "category"
            ? uiText("? Записите ще се запазят без тази категория.")
            : v.kind === "card" && parent(v.type) === "labs"
              ? uiText("? Можеш да върнеш записа и платната му от Настройки → Кошче.")
              : "?")
      }
    >
      {backup.bar}
      {topicPicker}
      {c && !existing && (c.type === "simulator" || c.type === "experiment") && (
        <Label title={uiText("Вид")}>
          <select
            value={c.type}
            onChange={(e) => {
              const type = e.target.value === "experiment" ? "experiment" : "simulator";
              patch({ type, tone: labels[type][3] });
            }}
          >
            <option value="simulator">{uiText("Симулация")}</option>
            <option value="experiment">{uiText("Експеримент")}</option>
          </select>
        </Label>
      )}
      <Label title={uiText("Име")}>
        <input
          data-start
          required
          maxLength={v.kind === "category" ? 48 : 120}
          value={v.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </Label>
      {v.kind === "category" && (
        <Label title={uiText("Родителска категория")}>
          <select
            value={v.parent || ""}
            onChange={(e) => patch({ parent: e.target.value || undefined })}
          >
            <option value="">{uiText("Основна")}</option>
            {ctx.categories
              .filter((x) => x.id !== v.id && x.parent !== v.id)
              .map((x) => (
                <option value={x.id} key={x.id}>
                  {x.name}
                </option>
              ))}
          </select>
        </Label>
      )}
      {c && (
        <>
          {(c.type === "decision" || c.type === "doc") && (
            <Label title={uiText("Проект")}>
              <select
                value={projectRecordOwner(c, ctx.projects, ctx.graph)?.id || ""}
                onChange={(e) => patch({ projectId: e.target.value })}
              >
                {ctx.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Label>
          )}
          <div className="s-pair">
            {state && !(c.steps.length && ["goal", "plan", "exercise"].includes(c.type)) && (
              <Label title={uiText("Статус")}>
                <select value={c.status} onChange={(e) => patch({ status: Number(e.target.value) })}>
                  {state.map((s, i) => (
                    <option key={s} value={i}>
                      {uiText(s)}
                    </option>
                  ))}
                </select>
              </Label>
            )}
            {parent(c.type) === "personal" && (
              <Label title={uiText("Срок")}>
                <input
                  type="date"
                  min="0001-01-01"
                  max="9999-12-31"
                  value={c.date}
                  onChange={(e) => patch({ date: e.target.value })}
                />
              </Label>
            )}
          </div>
          {c.type === "note" ? (
            markdownField("details")
          ) : (
            <Label
              title={
                c.type === "book"
                  ? uiText("Автор")
                  : c.type === "decision"
                    ? uiText("Контекст")
                    : uiText("Описание")
              }
            >
              <textarea
                value={c.details}
                rows={3}
                maxLength={32000}
                onChange={(e) => patch({ details: e.target.value })}
              />
            </Label>
          )}
          {second && ["doc", "decision", "book", "sheet"].includes(c.type) ? (
            <>
              <b>{second}</b>
              {markdownField("extra")}
            </>
          ) : (
            second && (
              <Label title={second}>
                <textarea
                  className={c.type === "sheet" ? "x-code" : ""}
                  rows={5}
                  value={c.extra}
                  maxLength={32000}
                  onChange={(e) => patch({ extra: e.target.value })}
                />
              </Label>
            )
          )}
        </>
      )}
      {tagField}
      {extras}
      {issue && (
        <div role="alert" className="s-error">
          {issue}
        </div>
      )}
    </Form>
  );
}
