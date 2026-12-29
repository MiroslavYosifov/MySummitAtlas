import { emptyTask, type Plan, type Task } from "../plan/model";
import { simID, type Project, type Todo, type Workspace, type WorkTask } from "../workspace/model";

/** The next date of a repeating task. A task without a date repeats from today. */
export function nextDate(date: string, repeat: NonNullable<Todo["repeat"]>, now = new Date()) {
  const start =
    date ||
    [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
  const d = new Date(start + "T12:00:00Z");
  if (repeat === "monthly") {
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + 1);
    const last = new Date(d);
    last.setUTCMonth(last.getUTCMonth() + 1);
    last.setUTCDate(0);
    d.setUTCDate(Math.min(last.getUTCDate(), day));
  } else d.setUTCDate(d.getUTCDate() + (repeat === "daily" ? 1 : 7));
  return d.toISOString().slice(0, 10);
}

type Records = { plan: Plan; projects: Project[] };
export const taskRecords = ({ library, snapshot }: Workspace): Records => ({
  plan: snapshot.plan,
  projects: library.items.filter((entry) => entry.kind === "project"),
});

/** The record to save, or the reason why the change is not allowed. */
export type TaskChange = { entry: Project } | { plan: Plan };
export type TaskProblem =
  | { problem: "blocked"; by: string }
  | { problem: "blocked_together" | "repeats" | "missing_task" | "missing_project" };

type Steps = { steps?: { text: string; done: boolean }[] };
const unchecked = (task: Steps) => task.steps?.map((s) => ({ ...s, done: false }));
const newId = () => "item-" + crypto.randomUUID();

/**
 * Add, change or delete one task. A task without an ID is new.
 * Finishing a repeating task adds an unfinished copy with the next date.
 */
export function changeTask({ plan, projects }: Records, task: WorkTask, deleting = false): TaskChange | TaskProblem {
  const { project, id, ...fields } = task;
  const owner = projects.find((p) => p.id === project);
  const siblings: { id: string | number; status: string; title: string }[] =
    project === simID ? plan.tasks : (owner?.todos ?? []);
  const previous = siblings.find((x) => String(x.id) === id);
  const blocker = siblings.find((x) => String(x.id) === task.depends);
  const finishing = !deleting && task.status === "Done";
  if (finishing && blocker && blocker.status !== "Done") return { problem: "blocked", by: blocker.title };

  const repeat = finishing && previous && previous.status !== "Done" && task.repeat;
  const copy = repeat
    ? { ...fields, status: "To do" as const, date: nextDate(task.date, repeat), depends: undefined }
    : null;
  if (repeat) fields.repeat = undefined;

  if (project === simID) {
    const existing = plan.tasks.find((x) => String(x.id) === id);
    if (id && !existing) return { problem: "missing_task" };
    const next: Task = { ...(existing || emptyTask(plan.nextTask, task.status, 0)), ...fields };
    const tasks = deleting
      ? plan.tasks.filter((x) => x.id !== next.id)
      : existing
        ? plan.tasks.map((x) => (x.id === next.id ? next : x))
        : [next, ...plan.tasks];
    if (copy) tasks.unshift({ ...next, ...copy, id: plan.nextTask, steps: unchecked(next)! });
    return { plan: { ...plan, tasks, nextTask: plan.nextTask + (existing && !copy ? 0 : 1) } };
  }

  if (!owner) return { problem: "missing_project" };
  const todos = deleting
    ? owner.todos.filter((x) => x.id !== id)
    : id
      ? owner.todos.map((x) => (x.id === id ? { ...fields, id } : x))
      : [{ ...fields, id: newId() }, ...owner.todos];
  if (copy) todos.unshift({ ...copy, steps: unchecked(copy), id: newId() });
  return { entry: { ...owner, todos } };
}

/** Repeating tasks are finished one by one, because each one adds its next date. */
export const finishesRepeating = (tasks: WorkTask[], status: WorkTask["status"]) =>
  status === "Done" && tasks.some((t) => t.repeat && t.status !== "Done");

/** Move several tasks of one project to the same status. */
export function moveTasks(
  { plan, projects }: Records,
  project: string,
  ids: ReadonlySet<string>,
  status: WorkTask["status"],
): TaskChange | TaskProblem {
  const owner = projects.find((p) => p.id === project);
  const list: { id: string | number; status: string; depends?: string }[] =
    project === simID ? plan.tasks : (owner?.todos ?? []);
  const blocked = list.some(
    (t) =>
      ids.has(String(t.id)) &&
      t.depends &&
      !ids.has(t.depends) &&
      list.some((d) => String(d.id) === t.depends && d.status !== "Done"),
  );
  if (status === "Done" && blocked) return { problem: "blocked_together" };
  const move = <T extends { id: string | number }>(t: T) => (ids.has(String(t.id)) ? { ...t, status } : t);
  if (project === simID) return { plan: { ...plan, tasks: plan.tasks.map(move) } };
  return owner ? { entry: { ...owner, todos: owner.todos.map(move) } } : { problem: "missing_project" };
}
