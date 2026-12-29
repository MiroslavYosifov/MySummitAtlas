"use client";

import { useState } from "react";
import { Archive, Upload, History, Trash2 } from "lucide-react";
import type { Entry } from "@/shared/workspace/model";
import type { Plan } from "@/shared/plan/model";
import { MAX_ARCHIVE_BYTES } from "@/shared/archive-limits";
import type { MemoryRow } from "@/shared/contracts/recovery";
import {
  forgetMemory, listMemories, loadBackup, loadMemory, restoreArchive, restoreFile, type Archive as Bundle,
} from "../api/recovery";
import { t as uiText, uiLocale } from "../i18n";
import type { Context } from "../core/context";
import { looseLab, looseTopic } from "@/shared/labs/labTree";

function download(b: Bundle) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: "application/json" }));
  a.download = "summit-" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2500);
}

export function Recovery({ ctx, versions }: { ctx: Context; versions?: string }) {
  const [rows, list] = useState<MemoryRow[] | null>(null),
    [selected, set] = useState<{ file: File; bundle: Bundle } | null>(null),
    [msg, tell] = useState(""),
    [busy, wait] = useState(false),
    [replace, mode] = useState(false);
  const [before, snapshot] = useState<Bundle | null>(null);
  const file = selected?.bundle;
  const { api } = ctx;
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    wait(true);
    tell("");
    try {
      await fn();
    } catch (e) {
      tell(e instanceof Error ? e.message : uiText("Неуспешно действие."));
    } finally {
      wait(false);
    }
  };
  const read = () => listMemories(versions).then(list);
  async function restore(r: MemoryRow) {
    const item = await loadMemory(r.id);
    if (!item) throw Error(uiText("Записът вече не е наличен."));
    let ok = false;
    if (r.kind === "canvas") {
      if (!ctx.cards.some((c) => c.id === r.ref)) throw Error(uiText("Първо възстанови лабораторията."));
      const b = await loadBackup();
      const result = await restoreArchive({ workspace: [], canvases: [item] }, b.stamp);
      ok = !!result.count;
    } else if (r.kind === "task") {
      const project = ctx.projects.find((p) => p.id === r.ref);
      if (!project) throw Error(uiText("Първо възстанови проекта."));
      if (r.ref === "project-sim") {
        const p = api.data.snapshot.plan;
        const extra = (item as Plan["tasks"])
          .filter((t) => !p.tasks.some((x) => x.id === t.id))
          .map((t) => ({
            ...t,
            milestone: p.milestones.some((m) => m.id === t.milestone) ? t.milestone : 0,
            decision: p.decisions.some((m) => m.id === t.decision) ? t.decision : 0,
          }));
        ok =
          !!extra.length &&
          (await api.savePlan({
            ...p,
            tasks: [...p.tasks, ...extra],
            nextTask: Math.max(p.nextTask, ...extra.map((t) => t.id + 1)),
          }));
      } else {
        const extra = (item as typeof project.todos).filter(
          (t) => !project.todos.some((x) => x.id === t.id),
        );
        ok =
          !!extra.length &&
          (await api.store({
            ...project,
            todos: [
              ...project.todos,
              ...extra.map((t) => ({
                ...t,
                milestone: project.planning?.milestones.some((x) => x.id === t.milestone)
                  ? t.milestone
                  : 0,
                decision: project.planning?.decisions.some((x) => x.id === t.decision) ? t.decision : 0,
              })),
            ],
          }));
      }
    } else {
      if (Array.isArray(item)) throw Error(uiText("Записът вече не е наличен."));
      if (!versions && api.data.library.items.some((e) => e.id === item.id))
        throw Error(uiText("Записът вече съществува."));
      if (
        versions &&
        !confirm(uiText("Да върна съдържанието от избраната версия? Текущата ще остане в историята."))
      )
        return;
      if (item.kind === "topic" && item.labId !== looseLab && !ctx.labs.byLab.has(item.labId))
        throw Error(uiText("Първо възстанови лаба от кошчето."));
      if (
        item.kind === "card" &&
        item.topicId &&
        item.topicId !== looseTopic &&
        !ctx.labs.byTopic.has(item.topicId)
      )
        throw Error(uiText("Първо възстанови темата от кошчето."));
      ok = await api.store(
        item.kind === "card" && item.folder
          ? {
              ...item,
              // An older version keeps the current folder. A deleted folder must not block a restore.
              folder: versions
                ? ctx.cards.find((c) => c.id === item.id)?.folder
                : ctx.folders.find((f) => f.id === item.folder)?.id,
            }
          : item,
      );
    }
    if (!ok) throw Error(uiText("Не е възстановено. Провери дали записът вече съществува."));
    if (!versions) await forgetMemory(r.id);
    await read();
    tell(uiText("Възстановено успешно."));
  }
  return (
    <div className="u-stack">
      <div className="u-line">
        {!versions && (
          <>
            <button
              type="button"
              disabled={busy}
              className="s-btn"
              onClick={() => run(async () => download(await loadBackup()))}
            >
              <Archive size={16} />
              {uiText("Изтегли архив")}
            </button>
            <label className="s-btn">
              <Upload size={16} />
              {uiText("Внеси JSON")}
              <input
                hidden
                style={{ display: "none" }}
                type="file"
                accept=".json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f)
                    void run(async () => {
                      set(null);
                      mode(false);
                      if (f.size > MAX_ARCHIVE_BYTES) throw Error(uiText("Максимум 32 MB."));
                      const b = JSON.parse(await f.text());
                      if (
                        !Array.isArray(b?.workspace) ||
                        b.workspace.some((v: Entry) => !v || typeof v.id !== "string") ||
                        (b.canvases && !Array.isArray(b.canvases)) ||
                        b.canvases?.some((v: { canvas: string }) => !v || typeof v.canvas !== "string")
                      )
                        throw Error(uiText("Невалиден архив на MySummitAtlas."));
                      snapshot(await loadBackup());
                      set({ file: f, bundle: b });
                    });
                }}
              />
            </label>
          </>
        )}
        <button
          type="button"
          className="s-btn"
          disabled={busy}
          onClick={() => (rows ? list(null) : run(read))}
        >
          {versions ? <History size={16} /> : <Trash2 size={16} />}
          {versions ? uiText("История на версиите") : uiText("Кошче")}
        </button>
      </div>
      {selected && file && before && (
        <div className="u-stack u-hint">
          <b>{uiText("Преглед на архива")}</b>
          <span>
            {file.workspace.length}{" "}{uiText("записа ·")}{" "}{file.canvases?.length || 0}{" "}{uiText(file.simPlan?"платна ·":"платна.")}{" "}
            {file.simPlan && <>{uiText("със")}{" "}{uiText("плана на Simulation Editor")}</>}
          </span>
          <span>
            {uiText("Съвпадат")}{" "}{file.workspace.filter((x) => before.workspace.some((y) => x.id === y.id)).length}{" "}
            {uiText("записа и")}{" "}
            {file.canvases?.filter((x) => before.canvases?.some((y) => x.canvas === y.canvas)).length ||
              0}{" "}
            {uiText("платна.")}
          </span>
          <label>
            <input type="checkbox" checked={replace} onChange={(e) => mode(e.target.checked)} />{" "}{uiText(file.simPlan?"Замени съвпадащите записи и включения план на Simulation Editor":"Замени съвпадащите записи")}
          </label>
          <small>
            {uiText("При замяна автоматично изтегляме копие на текущото състояние. Записите извън архива остават.")}
          </small>
          <div className="u-line">
            <button
              type="button"
              className="s-btn accent"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (replace) download(before);
                  const r = await restoreFile(selected.file, file, before.stamp, replace);
                  if (!r.count) {
                    tell(uiText("Няма нови записи."));
                    return;
                  }
                  await api.refresh(true);
                  ctx.open(null);
                  api.setNotice(uiText("Възстановени записи и платна · ") + r.count);
                })
              }
            >
              {replace ? uiText("Възстанови със замяна") : uiText("Добави липсващите")}
            </button>
            <button className="s-btn" type="button" onClick={() => set(null)}>
              {uiText("Отказ")}
            </button>
          </div>
        </div>
      )}
      {rows && (
        <div className="u-scroll">
          {!rows.length && (
            <p className="u-muted">
              {versions ? uiText("Все още няма предишни версии.") : uiText("Кошчето е празно.")}
            </p>
          )}
          {rows.map((r) => (
            <div key={r.id} className="u-line u-row">
              <span style={{ flex: 1 }}>
                {r.title}
                <small className="u-muted">
                  {r.kind === "canvas" ? uiText("Платно · ") : r.kind === "task" ? uiText("Задача · ") : ""}
                  {new Date(r.created).toLocaleString(uiLocale())}
                </small>
              </span>
              <button
                type="button"
                className="s-link"
                disabled={busy}
                onClick={() => run(() => restore(r))}
              >
                {uiText("Възстанови")}
              </button>
              {!versions && (
                <button
                  type="button"
                  className="s-link"
                  title={uiText("Премахни от кошчето")}
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      if (confirm(uiText("Да премахна ли копието от кошчето завинаги?"))) {
                        await forgetMemory(r.id);
                        await read();
                      }
                    })
                  }
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {(busy || msg) && (
        <span role="status" className="u-muted">
          {busy ? uiText("Обработване…") : msg}
        </span>
      )}
    </div>
  );
}
