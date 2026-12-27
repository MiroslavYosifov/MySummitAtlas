"use client";

import { PanelsTopLeft } from "lucide-react";
import { useState } from "react";
import type { Context } from "../workspace/context";
import {
  type Board,
  type Widget,
  widget,
  type WidgetType,
  widgetNames,
  widgetTypes,
} from "@/shared/workspace/catalog";
import { idFor, stageBG } from "@/shared/workspace/model";
import { clean, StepFields } from "../ui/StepFields";
import { t as uiText } from "../i18n";
import { Form } from "../ui/RecordForm";
import { Label, Shade, CheckField } from "../ui/fields";
import { widgetTitle } from "./widgetTitle";
import { Choose } from "../ui/Connections";

export function WidgetEditor({
  ctx,
  board,
  initial,
}: {
  ctx: Context;
  board: Board;
  initial?: Widget;
}) {
  const [base] = useState(() => initial || widget(idFor("widget"), "tasks"));
  const [w, set] = useState(base),
    [issue, warn] = useState("");
  const patch = (p: Partial<Widget>) => {
    set({ ...w, ...p });
    warn("");
  };
  const store = async (widgets: Widget[]) => {
    if (await ctx.api.store({ ...board, widgets })) ctx.open(null);
  };
  const save = async () => {
    const v = { ...w, name: w.name.trim(), steps: clean(w.steps) };
    if (!v.name) return warn(uiText("Въведи заглавие."));
    if (v.type === "links" && !v.ids.length) return warn(uiText("Избери поне една връзка."));
    if (v.type === "checklist" && !v.steps.length) return warn(uiText("Добави поне една стъпка."));
    if (v.type === "collection" && !ctx.categories.some((c) => c.id === v.source))
      return warn(uiText("Първо създай категория от менюто „Категории“."));
    await store(initial ? board.widgets.map((x) => (x.id === v.id ? v : x)) : [...board.widgets, v]);
  };
  function switchType(k: WidgetType) {
    const next = widget(w.id, k);
    set({
      ...next,
      name: w.name === widgetNames[w.type] ? next.name : w.name,
      tone: w.tone,
      wide: w.wide,
      source: k === "collection" ? ctx.categories[0]?.id || "" : "",
    });
    warn("");
  }
  return (
    <Form
      icon={PanelsTopLeft}
      ctx={ctx}
      existing={!!initial}
      title={initial ? uiText("Редактирай уиджет") : uiText("Нов уиджет")}
      dirty={JSON.stringify(w) !== JSON.stringify(base)}
      save={save}
      remove={() => store(board.widgets.filter((x) => x.id !== w.id))}
      info={
        uiText("Да изтрия ли уиджета „") +
        widgetTitle(w) +
        uiText("“ заедно със съдържанието му? Свързаните записи ще се запазят.")
      }
    >
      <Label title={uiText("Вид уиджет")}>
        <select data-start value={w.type} onChange={(e) => switchType(e.target.value as WidgetType)}>
          {widgetTypes.map((k) => (
            <option key={k} value={k}>
              {uiText(widgetNames[k])}
            </option>
          ))}
        </select>
      </Label>
      <Label title={uiText("Заглавие")}>
        <input
          required
          maxLength={120}
          value={widgetTitle(w)}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </Label>
      {w.type === "tasks" && (
        <div className="s-pair">
          <Label title={uiText("Проект")}>
            <select value={w.source} onChange={(e) => patch({ source: e.target.value })}>
              <option value="">{uiText("Всички")}</option>
              {ctx.projects
                .filter((p) => !p.archived)
                .map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </Label>
          <Label title={uiText("Статус")}>
            <select value={w.filter} onChange={(e) => patch({ filter: e.target.value })}>
              <option value="active">{uiText("Незавършени")}</option>
              {Object.entries(stageBG).map(([v, n]) => (
                <option key={v} value={v}>
                  {uiText(n)}
                </option>
              ))}
              <option value="all">{uiText("Всички")}</option>
            </select>
          </Label>
        </div>
      )}
      {w.type === "progress" && (
        <Label title={uiText("Учебна пътека")}>
          <select value={w.source} onChange={(e) => patch({ source: e.target.value })}>
            <option value="">{uiText("Всички")}</option>
            {ctx.courses.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Label>
      )}
      {w.type === "collection" && (
        <Label title={uiText("Категория")}>
          <select value={w.source} onChange={(e) => patch({ source: e.target.value })}>
            <option value="">{uiText("Избери категория")}</option>
            {ctx.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Label>
      )}
      {w.type === "counter" && (
        <div className="s-pair">
          <Label title={uiText("Стойност")}>
            <input
              type="number"
              min={0}
              max={10000000}
              required
              value={w.value}
              onChange={(e) => patch({ value: +e.target.value })}
            />
          </Label>
          <Label title={uiText("Цел")}>
            <input
              type="number"
              required
              min={1}
              max={10000000}
              value={w.target || ""}
              onChange={(e) => patch({ target: +e.target.value })}
            />
          </Label>
        </div>
      )}
      {w.type === "date" && (
        <Label title={uiText("Крайна дата")}>
          <input
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            required
            value={w.date}
            onChange={(e) => patch({ date: e.target.value })}
          />
        </Label>
      )}
      {w.type === "note" && (
        <Label title={uiText("Съдържание")}>
          <textarea
            maxLength={8000}
            rows={6}
            value={w.details}
            onChange={(e) => patch({ details: e.target.value })}
          />
        </Label>
      )}
      {w.type === "links" && (
        <Choose ctx={ctx} exclude={board.id} ids={w.ids} set={(ids) => patch({ ids })} />
      )}
      {w.type === "checklist" && <StepFields items={w.steps} update={(steps) => patch({ steps })} />}
      <Shade value={w.tone} choose={(tone) => patch({ tone })} />
      <Label title={uiText("Височина")}>
        <select
          value={w.height || 0}
          onChange={(e) => patch({ height: Number(e.target.value) || undefined })}
        >
          <option value={0}>{uiText("Автоматична")}</option>
          <option value={200}>{uiText("Компактна")}</option>
          <option value={340}>{uiText("Средна")}</option>
          <option value={540}>{uiText("Голяма")}</option>
        </select>
      </Label>
      <CheckField title={uiText("На цял ред")} value={w.wide} toggle={() => patch({ wide: !w.wide })} />
      {issue && (
        <div className="s-error" role="alert">
          {issue}
        </div>
      )}
    </Form>
  );
}
