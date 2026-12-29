"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { changeTask, finishesRepeating, moveTasks, taskRecords, type TaskChange, type TaskProblem } from "@/shared/domain/tasks";
import type { Plan } from "@/shared/plan/model";
import type { Entry, WorkTask, Workspace } from "@/shared/workspace/model";
import { cleanWorkspace } from "@/shared/workspace/references";
import { ApiFailure } from "../api/http";
import * as api from "../api/workspace";
import { t as uiText } from "../i18n";
import { announceChange, useRemoteChanges } from "./useRemoteChanges";
import { applyEntry, applyPlan, applyRemoval, applySync } from "./workspaceState";

function saveProblem(error: unknown) {
  if (!(error instanceof ApiFailure)) return uiText("Връзката прекъсна. Обнови данните, за да провериш записа.");
  switch (error.code) {
    case "invalid_reference":
      return uiText("Някоя от връзките вече не е налична. Обнови данните и опитай отново.");
    case "conflict":
      return uiText("Има промяна в друг раздел. Обнови данните и повтори редакцията.");
    case "sign_in_required":
      return uiText("Сесията е изтекла. Влез отново в MySummitAtlas.");
    case "too_large":
      return uiText("Твърде голям запис. Съкрати текста и опитай отново.");
    default:
      return uiText("Записът не успя. Провери данните и опитай отново.");
  }
}

function taskProblem(result: TaskProblem) {
  switch (result.problem) {
    case "blocked":
      return uiText("Първо завърши „") + result.by + "“.";
    case "blocked_together":
      return uiText("Първо завърши зависимите задачи.");
    case "repeats":
      return uiText("Завършвай повтарящите се задачи поотделно, за да се създаде следващият срок.");
    case "missing_task":
      return uiText("Задачата е премахната. Обнови данните.");
    case "missing_project":
      return uiText("Проектът липсва. Обнови данните.");
  }
}

function taskMessage(task: WorkTask, deleting: boolean) {
  if (deleting) return uiText("Задачата е изтрита");
  if (!task.id) return uiText("Задачата е добавена");
  return task.status === "Done" ? uiText("Задачата е завършена") : uiText("Задачата е обновена");
}

/** The person's records, kept in step with the server. All changes go through here. */
export function useWorkspace(initial: Workspace, inEditor: boolean) {
  const [raw, setData] = useState(initial);
  const data = useMemo(() => cleanWorkspace(raw), [raw]);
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
      const known = latest.current;
      let next: Workspace;
      if (manual) next = await api.loadWorkspace();
      else {
        const changes = await api.syncWorkspace({
          account: known.account,
          revision: known.snapshot.revision,
          versions: known.library.versions,
        });
        if (!changes) return true;
        next = applySync(known, changes);
      }
      // A save or an open form that started meanwhile wins.
      if (pending.current || seq !== serial.current || (!manual && editing.current)) return false;
      setData(next);
      setError("");
      return true;
    } catch {
      if (manual) setError(uiText("Няма връзка. Опитай пак след малко."));
      return false;
    }
  }, []);
  useRemoteChanges(refresh);
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (pending.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(""), 2700);
    return () => clearTimeout(t);
  }, [notice]);

  /** Run one save at a time. `write` returns how to apply the answer. */
  async function save(write: () => Promise<(state: Workspace) => Workspace>, message: string) {
    if (pending.current) return false;
    pending.current = true;
    serial.current++;
    setSaving(true);
    setError("");
    try {
      setData(await write());
      if (message) setNotice(message);
      announceChange();
      return true;
    } catch (problem) {
      setError(saveProblem(problem));
      return false;
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }
  const put = (key: string, entry: Entry | null, message: string) =>
    save(async () => {
      const saved = await api.saveEntry(key, data.library.versions[key] || 0, entry);
      return (state) => applyEntry(state, key, saved);
    }, message);
  const store = (entry: Entry, message = "Промените са запазени") => put(entry.id, entry, message);
  const remove = (key: string) => put(key, null, uiText("Премахнато"));
  const savePlan = (plan: Plan, message = uiText("Планът е обновен")) =>
    save(async () => {
      const saved = await api.savePlan(plan, data.snapshot.revision);
      return (state) => applyPlan(state, plan, saved);
    }, message);
  const removeLab = (key: string, targets: Entry[]) =>
    save(async () => {
      const expected = Object.fromEntries(targets.map((e) => [e.id, data.library.versions[e.id] || 0]));
      const { versions } = await api.removeLab(key, expected);
      return (state) => applyRemoval(state, versions);
    }, uiText("Преместено в кошчето"));

  const keep = (change: TaskChange, message?: string) =>
    "plan" in change ? savePlan(change.plan, message) : store(change.entry, message);
  async function saveTask(task: WorkTask, deleting = false) {
    const result = changeTask(taskRecords(data), task, deleting);
    if (!("problem" in result)) return keep(result, taskMessage(task, deleting));
    setError(taskProblem(result));
    return false;
  }
  async function bulk(tasks: WorkTask[], status: WorkTask["status"]) {
    if (finishesRepeating(tasks, status)) {
      setError(taskProblem({ problem: "repeats" }));
      return false;
    }
    for (const project of new Set(tasks.map((t) => t.project))) {
      const ids = new Set(tasks.filter((t) => t.project === project).map((t) => t.id));
      const result = moveTasks(taskRecords(data), project, ids, status);
      if ("problem" in result) {
        setError(taskProblem(result));
        return false;
      }
      if (!(await keep(result, "plan" in result ? uiText("Задачите са обновени") : undefined))) return false;
    }
    return true;
  }
  return {
    bulk,
    savePlan,
    data,
    saving,
    store,
    remove,
    removeLab,
    saveTask,
    error,
    setError,
    notice,
    setNotice,
    refresh,
  };
}
export type StoreApi = ReturnType<typeof useWorkspace>;
