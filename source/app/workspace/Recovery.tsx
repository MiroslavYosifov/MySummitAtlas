"use client";
import { t as uiText, uiLocale } from "./i18n";

import { useEffect, useRef, useState } from "react";
import { Archive, History, Trash2, Upload } from "lucide-react";
import type { Context } from "./parts";
import type { Entry } from "./model";
import { looseLab, looseTopic } from "./labTree";
import type { Plan } from "../model";
import { INLINE_ARCHIVE_BYTES, MAX_ARCHIVE_BYTES } from "./archive-transfer";
const endpoint = "/api/recovery";
async function call(query = "", body?: object | string): Promise<any> {
  const r = await fetch(
    endpoint + query,
    body
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) }
      : { cache: "no-store" },
  );
  if (!r.ok)
    throw Error(
      r.status === 409
        ? uiText("Има промяна, активно генериране или твърде много платна. Обнови и опитай пак.")
        : r.status === 400
          ? uiText("Невалиден архив. Данните не са променени.")
          : r.status === 413
            ? uiText("Файлът е твърде голям.")
            : uiText("Неуспешна връзка. Опитай пак."),
    );
  return r.json();
}
export function useDraft<T>(
  key: string,
  initial: T,
  value: T,
  apply: (v: T) => void,
  disabled = false,
  flushOnLeave = false,
) {
  const pendingDraft = useRef<null | (() => void)>(null);
  useEffect(
    () => () => {
      if (flushOnLeave) pendingDraft.current?.();
    },
    [flushOnLeave],
  );
  const id = "draft-" + key,
    [found, set] = useState<{ value: T } | null>(null),
    [status, tell] = useState("");
  const dirty = JSON.stringify(initial) !== JSON.stringify(value);
  const queue = useRef(Promise.resolve()),
    closed = useRef(false),
    timer = useRef(0);
  useEffect(() => {
    let alive = true;
    closed.current = false;
    set(null);
    tell("");
    if (!disabled)
      call("?id=" + encodeURIComponent(id))
        .then((d) => {
          if (alive && d && JSON.stringify(d.value) !== JSON.stringify(initial)) set(d);
        })
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id, disabled]);
  function clear() {
    closed.current = true;
    clearTimeout(timer.current);
    set(null);
    tell("");
    queue.current = queue.current.then(() => call("", { op: "forget", id })).catch(() => {});
  }
  useEffect(() => {
    pendingDraft.current = null;
    if (disabled || !dirty) return;
    closed.current = false;
    tell(uiText("Запазване на черновата…"));
    const save = () => {
      pendingDraft.current = null;
      clearTimeout(timer.current);
      if (closed.current) return;
      queue.current = queue.current
        .then(() => call("", { op: "draft", id, data: { value } }))
        .then(() => {
          if (!closed.current) tell(uiText("Черновата е запазена"));
        })
        .catch(() => tell(uiText("Черновата не е запазена")));
    };
    pendingDraft.current = save;
    timer.current = window.setTimeout(save, 850);
    window.addEventListener("pagehide", save);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("pagehide", save);
    };
  }, [id, value, dirty, disabled]);
  return {
    clear,
    bar: found ? (
      <div className="u-line u-hint">
        {uiText("Има чернова")}{" "}
        <button
          type="button"
          className="s-link"
          onClick={() => {
            apply(found.value);
            set(null);
          }}
        >
          {uiText("Възстанови")}
        </button>
        <button type="button" className="s-link" onClick={clear}>
          {uiText("Забрави")}
        </button>
      </div>
    ) : status && dirty ? (
      <small role="status" className="u-muted">
        {status}
      </small>
    ) : null,
  };
}
type Row = { id: string; ref: string; kind: string; title: string; created: number };
type Bundle = { workspace: Entry[]; simPlan?: Plan; canvases?: { canvas: string }[]; stamp?: string };
async function restoreFile(file: File, archive: Bundle, stamp: string | undefined, replace: boolean) {
  if (file.size <= INLINE_ARCHIVE_BYTES) {
    const body = JSON.stringify({ op: "restore", archive, replace, stamp });
    if (new Blob([body]).size <= INLINE_ARCHIVE_BYTES) return call("", body);
  }
  const { id, url } = await call("", { op: "stageArchive" });
  try {
    const upload = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: file,
    });
    if (upload.status === 413) throw Error(uiText("Файлът е твърде голям."));
    if (!upload.ok) throw Error(uiText("Неуспешна връзка. Опитай пак."));
    return await call("", { op: "restoreArchive", id, replace, stamp });
  } catch (error) {
    await call("", { op: "discardArchive", id }).catch(() => {});
    throw error;
  }
}

function download(b: Bundle) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: "application/json" }));
  a.download = "summit-" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2500);
}
export function Recovery({ ctx, versions }: { ctx: Context; versions?: string }) {
  const [rows, list] = useState<Row[] | null>(null),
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
  const read = () => call(versions ? "?versions=" + versions : "").then(list);
  async function restore(r: Row) {
    const item = await call("?id=" + r.id);
    if (!item) throw Error(uiText("Записът вече не е наличен."));
    let ok = false;
    if (r.kind === "canvas") {
      if (!ctx.cards.some((c) => c.id === r.ref)) throw Error(uiText("Първо възстанови лабораторията."));
      const b = await call("?backup");
      const result = await call("", {
        op: "restore",
        archive: { workspace: [], canvases: [item] },
        stamp: b.stamp,
      });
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
      ok = await api.store(item);
    }
    if (!ok) throw Error(uiText("Не е възстановено. Провери дали записът вече съществува."));
    if (!versions) await call("", { op: "forget", id: r.id });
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
              onClick={() => run(async () => download(await call("?backup")))}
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
                        throw Error(uiText("Невалиден архив на Summit."));
                      snapshot(await call("?backup"));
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
            {file.workspace.length}{" "}{uiText("записа ·")}{" "}{file.canvases?.length || 0}{" "}{uiText("платна ·")}{" "}
            {file.simPlan ? uiText("със") : uiText("без")}{" "}{uiText("плана на Simulation Editor")}
          </span>
          <span>
            {uiText("Съвпадат")}{" "}{file.workspace.filter((x) => before.workspace.some((y) => x.id === y.id)).length}{" "}
            {uiText("записа и")}{" "}
            {file.canvases?.filter((x) => before.canvases?.some((y) => x.canvas === y.canvas)).length ||
              0}{" "}
            {uiText("платна.")}
          </span>
          <label>
            <input type="checkbox" checked={replace} onChange={(e) => mode(e.target.checked)} />{" "}{uiText("Замени съвпадащите записи и включения план на Simulation Editor")}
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
                        await call("", { op: "forget", id: r.id });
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
