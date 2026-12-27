"use client";
import { t as uiText } from "../i18n";

import { cleanWorkspace } from "@/shared/workspace/references";
import { canonicalEntry } from "@/shared/workspace/model";
import { useMemo, useEffect, useLayoutEffect, useState, useRef, useCallback } from "react";
import { nextDate } from "./dates";
import { emptyTask, type Plan, type Task } from "@/shared/plan/model";
import { simID, type WorkTask, type Project, type Workspace, type Entry } from "@/shared/workspace/model";

export function useWorkspace(initial: Workspace, inEditor: boolean) {
  const [raw, setData] = useState(initial);
  const data = useMemo(()=>cleanWorkspace(raw),[raw]);
  const latest = useRef(data);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef(false),
    serial = useRef(0),
    editing = useRef(inEditor);
  useLayoutEffect(() => {
    latest.current = data;
    editing.current = inEditor;
  }, [data, inEditor]);
  const refresh = useCallback(async (manual = false) => {
    if (pending.current || (!manual && editing.current)) return false;
    const seq = ++serial.current;
    try {
      const prev = latest.current;
      const r = await fetch(
        "/api/workspace",
        manual
          ? { cache: "no-store" }
          : {
              cache: "no-store",
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                account: prev.account,
                revision: prev.snapshot.revision,
                versions: prev.library.versions,
              }),
            },
      );
      if (r.status === 204) return true;
      if (!r.ok) throw Error();
      const delta = (await r.json()) as {
        full?: Workspace;
        rows?: { key: string; version: number; data: Entry | null }[];
        snapshot?: Workspace["snapshot"];
      };
      let next = manual ? (delta as Workspace) : delta.full;
      if (!next) {
        const items = new Map(prev.library.items.map((e) => [e.id, e])),
          versions = { ...prev.library.versions };
        for (const row of delta.rows || []) {
          versions[row.key] = row.version;
          if (row.data) items.set(row.key, canonicalEntry(row.data));
          else items.delete(row.key);
        }
        next = {
          ...prev,
          snapshot: delta.snapshot || prev.snapshot,
          library: { items: Array.from(items.values()), versions },
        };
      }
      if (pending.current || seq !== serial.current || (!manual && editing.current)) return false;
      setData(next);
      setError("");
      return true;
    } catch {
      if (manual) setError(uiText("Няма връзка. Опитай пак след малко."));
      return false;
    }
  }, []);
  useEffect(() => {
    const channel =
      typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("simplan-updated");
    let timer = 0;
    const renew = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => void refresh(), 200);
    };
    const page = (e: PageTransitionEvent) => {
      if (e.persisted) renew();
    };
    window.addEventListener("focus", renew);
    window.addEventListener("pageshow", page);
    channel?.addEventListener("message", renew);
    function warn(e: BeforeUnloadEvent) {
      if (pending.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => {
      clearTimeout(timer);
      channel?.close();
      window.removeEventListener("focus", renew);
      window.removeEventListener("pageshow", page);
      window.removeEventListener("beforeunload", warn);
    };
  }, [refresh]);
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(""), 2700);
    return () => clearTimeout(t);
  }, [notice]);
  async function send(
    record:
      | { key: string; entry: Entry | null }
      | { plan: Plan }
      | { op: "removeLab"; key: string; expected: Record<string, number> },
    message: string,
  ) {
    if (pending.current) return false;
    pending.current = true;
    serial.current++;
    setSaving(true);
    setError("");
    const sim = "plan" in record;
    const cascade = "op" in record;
    const body = sim
      ? { plan: record.plan, revision: data.snapshot.revision }
      : cascade
        ? record
        : { ...record, version: data.library.versions[record.key] || 0 };
    try {
      const r = await fetch(sim ? "/api/plan" : "/api/workspace", {
        method: "PUT",
        body: JSON.stringify(body),
        headers: { "Content-Type": "application/json" },
      });
      if (!r.ok) {
        setError(
          r.status === 422 ? uiText("Някоя от връзките вече не е налична. Обнови данните и опитай отново.") : r.status === 409
            ? uiText("Има промяна в друг раздел. Обнови данните и повтори редакцията.")
            : r.status === 401
              ? uiText("Сесията е изтекла. Влез отново в MySummitAtlas.")
              : r.status === 413
                ? uiText("Твърде голям запис. Съкрати текста и опитай отново.")
                : uiText("Записът не успя. Провери данните и опитай отново."),
        );
        return false;
      }
      if (sim) {
        const { revision, createdAt, updatedAt } = (await r.json()) as { revision: number; createdAt?: number; updatedAt?: number };
        setData((prev) => ({
          ...prev,
          snapshot: { revision, plan: { ...record.plan, createdAt, updatedAt } },
        }));
      } else if (cascade) {
        const { versions } = (await r.json()) as {
          versions: Record<string, number>;
        };
        setData((prev) => ({
          ...prev,
          library: {
            items: prev.library.items.filter((e) => !Object.hasOwn(versions, e.id)).map(e =>
              e.kind === "card" && e.type === "exercise" && e.topicId && Object.hasOwn(versions, e.topicId)
                ? { ...e, topicId: undefined } : e
            ),
            versions: { ...prev.library.versions, ...versions },
          },
        }));
      } else {
        const { entry, version } = (await r.json()) as {
          entry: Entry | null;
          version: number;
        };
        setData((prev) => {
          const items = prev.library.items.slice();
          const index = items.findIndex((i) => i.id === record.key);
          if (entry) {
            if (index < 0) items.push(entry);
            else items[index] = entry;
          } else if (index >= 0) items.splice(index, 1);
          return {
            ...prev,
            library: {
              items,
              versions: { ...prev.library.versions, [record.key]: version },
            },
          };
        });
      }
      if (message) setNotice(message);
      try {
        if (typeof BroadcastChannel !== "undefined") {
          const c = new BroadcastChannel("simplan-updated");
          c.postMessage("changed");
          c.close();
        }
      } catch {}
      return true;
    } catch {
      setError(uiText("Връзката прекъсна. Обнови данните, за да провериш записа."));
      return false;
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }
  const store = (entry: Entry, message = "Промените са запазени") =>
    send({ key: entry.id, entry }, message);
  const remove = (key: string) => send({ key, entry: null }, uiText("Премахнато"));
  async function saveTask(t: WorkTask, deleting = false) {
    const { project, id, ...fields } = t;
    const all = data.library.items.find(
      (x): x is Project => x.id === project && x.kind === "project",
    );
    const tasks = project === simID ? data.snapshot.plan.tasks : all?.todos || [];
    const prev = tasks.find((x) => String(x.id) === id);
    const blocks = tasks.find((x) => String(x.id) === t.depends);
    if (!deleting && t.status === "Done" && blocks && blocks.status !== "Done") {
      setError(uiText("Първо завърши „") + blocks.title + "“.");
      return false;
    }
    const repeat = !deleting && prev && prev.status !== "Done" && t.status === "Done" && t.repeat;
    const copy = repeat
      ? {
          ...fields,
          status: "To do" as const,
          date: nextDate(t.date, repeat),
          depends: undefined,
        }
      : null;
    if (repeat) fields.repeat = undefined;
    const message = deleting
      ? uiText("Задачата е изтрита")
      : !id
        ? uiText("Задачата е добавена")
        : t.status === "Done"
          ? uiText("Задачата е завършена")
          : uiText("Задачата е обновена");
    if (project === simID) {
      const old = data.snapshot.plan,
        existing = old.tasks.find((o) => String(o.id) === id);
      if (id && !existing) {
        setError(uiText("Задачата е премахната. Обнови данните."));
        return false;
      }
      const next: Task = {
        ...(existing || emptyTask(old.nextTask, t.status, 0)),
        ...fields,
      };
      const tasks = deleting
        ? old.tasks.filter((o) => o.id !== next.id)
        : existing
          ? old.tasks.map((o) => (o.id === next.id ? next : o))
          : [next, ...old.tasks];
      if (copy)
        tasks.unshift({
          ...next,
          ...copy,
          id: old.nextTask,
          steps: next.steps.map((s) => ({ ...s, done: false })),
        });
      return send(
        {
          plan: {
            ...old,
            tasks,
            nextTask: old.nextTask + (existing && !copy ? 0 : 1),
          },
        },
        message,
      );
    }
    const p = data.library.items.find(
      (i): i is Project => i.kind === "project" && i.id === project,
    );
    if (!p) {
      setError(uiText("Проектът липсва. Обнови данните."));
      return false;
    }
    const todos = deleting
      ? p.todos.filter((x) => x.id !== id)
      : id
        ? p.todos.map((o) => (o.id === id ? { ...fields, id } : o))
        : [{ ...fields, id: "item-" + crypto.randomUUID() }, ...p.todos];
    if (copy)
      todos.unshift({
        ...copy,
        steps: copy.steps?.map((s) => ({ ...s, done: false })),
        id: "item-" + crypto.randomUUID(),
      });
    return store({ ...p, todos }, message);
  }
  async function bulk(items: WorkTask[], status: WorkTask["status"]) {
    if (items.some((t) => t.repeat && t.status !== "Done" && status === "Done")) {
      setError(uiText("Завършвай повтарящите се задачи поотделно, за да се създаде следващият срок."));
      return false;
    }
    for (const project of new Set(items.map((x) => x.project))) {
      const ids = new Set(items.filter((t) => t.project === project).map((t) => t.id));
      const p = data.library.items.find(
        (x): x is Project => x.id === project && x.kind === "project",
      );
      const list = project === simID ? data.snapshot.plan.tasks : p?.todos || [];
      if (
        status === "Done" &&
        list.some(
          (t) =>
            ids.has(String(t.id)) &&
            t.depends &&
            !ids.has(t.depends) &&
            list.some((d) => String(d.id) === t.depends && d.status !== "Done"),
        )
      ) {
        setError(uiText("Първо завърши зависимите задачи."));
        return false;
      }
      if (project === simID) {
        const plan = data.snapshot.plan;
        if (
          !(await send(
            {
              plan: {
                ...plan,
                tasks: plan.tasks.map((t) => (ids.has(String(t.id)) ? { ...t, status } : t)),
              },
            },
            uiText("Задачите са обновени"),
          ))
        )
          return false;
      } else if (
        !p ||
        !(await store({
          ...p,
          todos: p.todos.map((t) => (ids.has(t.id) ? { ...t, status } : t)),
        }))
      )
        return false;
    }
    return true;
  }
  const savePlan = (plan: Plan) => send({ plan }, uiText("Планът е обновен"));
  return {
    bulk,
    savePlan,
    data,
    saving,
    store,
    remove,
    removeLab: (key: string, targets: Entry[]) =>
      send(
        {
          op: "removeLab",
          key,
          expected: Object.fromEntries(
            targets.map((e) => [e.id, data.library.versions[e.id] || 0]),
          ),
        },
        uiText("Преместено в кошчето"),
      ),
    saveTask,
    error,
    setError,
    notice,
    setNotice,
    refresh,
  };
}
export type StoreApi = ReturnType<typeof useWorkspace>;
