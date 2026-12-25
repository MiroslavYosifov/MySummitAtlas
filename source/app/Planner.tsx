"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import {
  CloudCheck,
  CloudUpload,
  CloudAlert,
  LayoutGrid,
  ChartNoAxesGantt,
  GitFork,
  FlaskConical,
  Pencil,
  FileJson,
  FileText,
  Undo2,
  Keyboard,
  Settings2,
  X,
  Check,
  LockKeyhole,
} from "lucide-react";
import {
  type Plan,
  type Snapshot,
  type Stage,
  type Task,
  emptyTask,
  completion,
  asMarkdown,
  code,
} from "./model";
import { ParticleField } from "./Art";
import { Menu, Dialog } from "./ui";
import { Board } from "./Board";
import { type Edit, Editor } from "./Forms";
import { Roadmap, Decisions } from "./Planning";
import { LabView } from "./Lab";

const sections = [
  ["Tasks", LayoutGrid],
  ["Roadmap", ChartNoAxesGantt],
  ["Decisions", GitFork],
  ["Storage lab", FlaskConical],
] as const;
type Page = (typeof sections)[number][0];
function download(plan: Plan, format: "md" | "json") {
  const url = URL.createObjectURL(
    new Blob([format === "md" ? asMarkdown(plan) : JSON.stringify(plan, null, 2)], {
      type: format === "md" ? "text/markdown" : "application/json",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download =
    (plan.name.toLowerCase().replace(/[^a-z0-9а-я]+/gi, "-") || "simulation") + "-plan." + format;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function sameContents(a: Plan, b: Plan) {
  const canonical = (p: Plan) =>
    JSON.stringify(p, (_k, v) =>
      v && typeof v === "object" && !Array.isArray(v)
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, v[k]]),
          )
        : v,
    );
  return canonical(a) === canonical(b);
}
function usePlanner(initial: Snapshot) {
  const [plan, setPlan] = useState(initial.plan);
  const [status, setStatus] = useState<"Saved" | "Saving" | "Unsaved">("Saved");
  const [error, setError] = useState<{ message: string; conflict: boolean } | null>(null);
  const history = useRef<Plan[]>([]),
    working = useRef(initial.plan),
    saved = useRef(initial.plan),
    rev = useRef(initial.revision),
    busy = useRef(false);
  const [toast, notify] = useState<{ message: string; undo: boolean } | null>(null);
  useEffect(() => {
    async function refreshFromWorkspace() {
      if (busy.current || working.current !== saved.current || document.querySelector("dialog[open]"))
        return;
      try {
        const response = await fetch("/api/plan", { cache: "no-store" });
        if (!response.ok) return;
        const remote = (await response.json()) as Snapshot;
        if (
          remote.revision > rev.current &&
          !busy.current &&
          working.current === saved.current &&
          !document.querySelector("dialog[open]")
        ) {
          rev.current = remote.revision;
          working.current = saved.current = remote.plan;
          history.current = [];
          setPlan(remote.plan);
        }
      } catch {
        /* Keep the last complete view while offline. */
      }
    }
    const channel =
      typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("simplan-updated");
    channel?.addEventListener("message", refreshFromWorkspace);
    window.addEventListener("focus", refreshFromWorkspace);
    const page = (e: PageTransitionEvent) => {
      if (e.persisted) void refreshFromWorkspace();
    };
    window.addEventListener("pageshow", page);
    return () => {
      channel?.close();
      window.removeEventListener("focus", refreshFromWorkspace);
      window.removeEventListener("pageshow", page);
    };
  }, []);
  const drain = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setStatus("Saving");
    setError(null);
    try {
      while (saved.current !== working.current) {
        const copy = working.current;
        const response = await fetch("/api/plan", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ plan: copy, revision: rev.current }),
        });
        const data = (await response.json()) as { revision: number; error?: string };
        if (!response.ok) {
          if (response.status === 409) {
            const latest = await fetch("/api/plan", { cache: "no-store" });
            if (latest.ok) {
              const remote: Snapshot = await latest.json();
              if (sameContents(remote.plan, copy)) {
                rev.current = remote.revision;
                saved.current = copy;
                continue;
              }
            }
          }
          setError({
            message: data.error || "Unable to save. Please retry.",
            conflict: response.status === 409,
          });
          setStatus("Unsaved");
          return;
        }
        rev.current = data.revision;
        saved.current = copy;
      }
      setStatus("Saved");
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("simplan-updated");
        channel.postMessage("saved");
        channel.close();
      }
    } catch {
      setStatus("Unsaved");
      setError({
        message: "Changes could not be saved. Check your connection and retry.",
        conflict: false,
      });
    } finally {
      busy.current = false;
    }
  }, []);
  const push = useCallback(
    (p: Plan, message: string, undoable = true) => {
      if (undoable) history.current = [...history.current.slice(-29), working.current];
      setPlan(p);
      working.current = p;
      notify({ message, undo: undoable });
      void drain();
    },
    [drain],
  );
  const undo = useCallback(() => {
    const prev = history.current.pop();
    if (prev) push(prev, "Change undone", false);
  }, [push]);
  useEffect(() => {
    function before(e: BeforeUnloadEvent) {
      if (working.current !== saved.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => notify(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);
  async function reload() {
    try {
      const latest = await fetch("/api/plan", { cache: "no-store" });
      if (!latest.ok) throw Error();
      const snapshot: Snapshot = await latest.json();
      rev.current = snapshot.revision;
      saved.current = snapshot.plan;
      working.current = snapshot.plan;
      history.current = [];
      setPlan(snapshot.plan);
      setStatus("Saved");
      setError(null);
    } catch {
      setError({
        message: "Could not load the saved plan. Try again when reconnected.",
        conflict: true,
      });
    }
  }
  return {
    plan,
    update: push,
    status,
    error,
    undo,
    canUndo: !!history.current.length,
    toast,
    notify,
    retry: drain,
    reload,
  };
}
export default function Planner({ initial }: { initial: Snapshot }) {
  const { plan, update, status, error, undo, canUndo, toast, notify, retry, reload } =
    usePlanner(initial);
  const [page, setPage] = useState<Page>("Tasks");
  const [editor, setEditor] = useState<Edit | null>(null);
  const [milestone, selectMilestone] = useState(-1);
  const [decision, selectDecision] = useState(0);
  const [showKeys, keys] = useState(false);
  const { count, total, pct } = completion(plan.tasks);
  useEffect(() => {
    const link = new URL(window.location.href);
    const task = initial.plan.tasks.find((t) => String(t.id) === link.searchParams.get("task"));
    const selected = initial.plan.decisions.find(
      (d) => String(d.id) === link.searchParams.get("decision"),
    );
    const section = link.searchParams.get("view");
    if (task) setEditor({ type: "task", isNew: false, value: task });
    else if (selected) {
      selectDecision(selected.id);
      setPage("Decisions");
    } else if (section === "roadmap") setPage("Roadmap");
    else if (section === "decisions") setPage("Decisions");
    else if (section === "lab") setPage("Storage lab");
    else return;
    for (const k of ["task", "decision", "view"]) link.searchParams.delete(k);
    window.history.replaceState(window.history.state, "", link);
  }, [initial]);
  function openSettings() {
    setEditor({ type: "project", isNew: false, value: { name: plan.name, summary: plan.summary } });
  }
  function openTask(t: Task, isNew = false) {
    setEditor({ type: "task", isNew, value: t });
  }
  function newTask(status: Stage = "To do", ms = -1) {
    openTask(emptyTask(plan.nextTask, status, ms >= 0 ? ms : 0), true);
  }
  function openDecision(id: number) {
    selectDecision(id);
    setPage("Decisions");
  }
  function save(d: Edit) {
    const p = { ...plan };
    let msg = "Project updated";
    if (d.type === "project") Object.assign(p, d.value);
    else if (d.type === "task") {
      p.tasks = d.isNew
        ? [d.value, ...plan.tasks]
        : plan.tasks.map((t) => (t.id === d.value.id ? d.value : t));
      if (d.isNew) p.nextTask++;
      msg = code(d.value.id) + (d.isNew ? " created" : " updated");
    } else if (d.type === "decision") {
      p.decisions = d.isNew
        ? [d.value, ...p.decisions]
        : p.decisions.map((v) => (v.id === d.value.id ? d.value : v));
      if (d.isNew) p.nextDecision++;
      selectDecision(d.value.id);
      msg = d.isNew ? "Decision added" : "Decision updated";
    } else {
      p.milestones = d.isNew
        ? [...p.milestones, d.value]
        : p.milestones.map((v) => (v.id === d.value.id ? d.value : v));
      if (d.isNew) p.nextMilestone++;
      msg = d.isNew ? "Milestone added" : "Milestone updated";
    }
    setEditor(null);
    update(p, msg);
  }
  function remove(d: Edit) {
    if (d.type === "project") return;
    const id = d.value.id;
    const p = { ...plan };
    if (d.type === "task") p.tasks = p.tasks.filter((t) => t.id !== id);
    if (d.type === "decision") {
      p.decisions = p.decisions.filter((v) => v.id !== id);
      p.tasks = p.tasks.map((t) => (t.decision === id ? { ...t, decision: 0 } : t));
    }
    if (d.type === "milestone") {
      p.milestones = p.milestones.filter((v) => v.id !== id);
      p.tasks = p.tasks.map((t) => (t.milestone === id ? { ...t, milestone: 0 } : t));
      if (milestone === id) selectMilestone(-1);
    }
    setEditor(null);
    update(p, d.type[0].toUpperCase() + d.type.slice(1) + " deleted");
  }
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (
        editor ||
        showKeys ||
        e.altKey ||
        ["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement)?.tagName) ||
        document.querySelector(".popup")
      )
        return;
      if (e.key.toLowerCase() === "n" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        newTask("To do", page === "Tasks" ? milestone : -1);
      }
      if (e.key.toLowerCase() === "z" && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      if (e.key === "?") keys(true);
    }
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  });
  const activeMilestone =
    milestone > 0 && !plan.milestones.some((m) => m.id === milestone) ? -1 : milestone;
  const props = { plan, update, newTask, editTask: openTask, edit: setEditor, openDecision };
  const Icon = status === "Saved" ? CloudCheck : status === "Saving" ? CloudUpload : CloudAlert;
  return (
    <>
      <header className="top">
        <div className="shell header">
          <button
            className="brand"
            onClick={() => {
              setPage("Tasks");
              selectMilestone(-1);
            }}
            aria-label="SimPlan tasks"
          >
            <img src="/favicon.svg" height="36" width="36" alt="" />
            SimPlan
          </button>
          <nav aria-label="Workspace">
            {sections.map(([label, NavIcon]) => (
              <button
                key={label}
                aria-current={page === label ? "page" : undefined}
                className={page === label ? "active" : ""}
                onClick={() => setPage(label)}
              >
                <NavIcon size={18} />
                {label}
              </button>
            ))}
          </nav>
          <div className="account">
            <a
              className="summit-return"
              href="/"
              title="Open Summit"
              aria-label="Open Summit workspace"
            >
              <img alt="" src="/hub/peak.svg" height="19" width="21" />
              <span>Summit</span>
            </a>
            <span
              className={"save-status " + status}
              role="status"
              title={status === "Saved" ? "All changes saved" : "Saving status"}
            >
              <Icon size={18} />
              {status}
            </span>
            <span className="separator" />
            <Menu label="Project menu" className="avatar" trigger="MY">
              {(close) => (
                <>
                  <div className="menu-label">
                    <LockKeyhole size={13} />
                    Private workspace
                  </div>
                  <button
                    onClick={() => {
                      window.location.assign("/");
                    }}
                  >
                    <LayoutGrid />
                    Summit workspace
                  </button>
                  <button
                    onClick={() => {
                      close();
                      openSettings();
                    }}
                  >
                    <Settings2 />
                    Project settings
                  </button>
                  <button
                    disabled={!canUndo}
                    onClick={() => {
                      close();
                      undo();
                    }}
                  >
                    <Undo2 />
                    Undo last change
                  </button>
                  <button
                    onClick={() => {
                      close();
                      keys(true);
                    }}
                  >
                    <Keyboard />
                    Keyboard shortcuts
                  </button>
                  <hr />
                  <button
                    onClick={() => {
                      close();
                      download(plan, "md");
                    }}
                  >
                    <FileText />
                    Export Markdown
                  </button>
                  <button
                    onClick={() => {
                      close();
                      download(plan, "json");
                    }}
                  >
                    <FileJson />
                    Export JSON
                  </button>
                </>
              )}
            </Menu>
          </div>
        </div>
      </header>
      <main className="shell main">
        {error && (
          <div className="error" role="alert">
            <CloudAlert size={20} />
            <span>{error.message}</span>
            <button onClick={() => download(plan, "json")}>Export copy</button>
            {error.conflict ? (
              <button
                onClick={() => {
                  download(plan, "json");
                  void reload();
                }}
              >
                Export & reload
              </button>
            ) : (
              <button onClick={retry}>Retry save</button>
            )}
          </div>
        )}
        <section className="hero">
          <ParticleField />
          <div className="hero-info">
            <div className="hero-title">
              <h1>{plan.name}</h1>
              <button
                className="icon-button"
                aria-label="Edit project"
                title="Edit project"
                onClick={openSettings}
              >
                <Pencil size={16} />
              </button>
            </div>
            {plan.summary && <p>{plan.summary}</p>}
            <div className="progress">
              <div
                className="meter"
                role="progressbar"
                aria-label="Overall task completion"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div style={{ width: pct + "%" }} />
              </div>
              <b>{pct}%</b>
              <span className="separator" />
              <span>
                {count} of {total} {total === 1 ? "task" : "tasks"} complete
              </span>
            </div>
          </div>
        </section>
        {page === "Tasks" && (
          <Board {...props} milestone={activeMilestone} selectMilestone={selectMilestone} />
        )}
        {page === "Roadmap" && (
          <Roadmap
            {...props}
            toBoard={(n) => {
              selectMilestone(n);
              setPage("Tasks");
              window.scrollTo(0, 0);
            }}
          />
        )}
        {page === "Decisions" && <Decisions {...props} select={selectDecision} current={decision} />}
        {page === "Storage lab" && <LabView {...props} />}
      </main>
      {editor && (
        <Editor edit={editor} save={save} close={() => setEditor(null)} plan={plan} remove={remove} />
      )}
      {showKeys && (
        <Dialog title="Keyboard shortcuts" close={() => keys(false)} small>
          <div className="dialog-content shortcuts">
            {[
              ["Create a task", "N"],
              ["Search tasks", "/"],
              ["Save an open form", "Ctrl / ⌘ + Enter"],
              ["Undo last change", "Ctrl / ⌘ + Z"],
              ["Close menu or dialog", "Esc"],
              ["Show shortcuts", "?"],
            ].map(([a, b]) => (
              <div className="between" key={b}>
                {a}
                <kbd>{b}</kbd>
              </div>
            ))}
            <p className="hint">
              Drag cards between columns or use the task menu to change status. Edit milestones in
              Roadmap and link decisions inside a task.
            </p>
          </div>
        </Dialog>
      )}
      {toast && !error && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast.message}
          {toast.undo && <button onClick={undo}>Undo</button>}
          <button aria-label="Dismiss" onClick={() => notify(null)}>
            <X size={15} />
          </button>
        </div>
      )}
    </>
  );
}
