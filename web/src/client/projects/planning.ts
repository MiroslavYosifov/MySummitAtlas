import type { Milestone, Decision, Plan } from "@/shared/plan/model";
import type { Planning, Project } from "@/shared/workspace/model";

export function getPlanning(project: Project): Planning {
  return project.planning ?? { milestones: [], decisions: [], nextMilestone: 1, nextDecision: 1 };
}
export function collectDecisions(projects: Project[]) {
  return projects.flatMap((p) =>
    (p.planning?.decisions ?? []).map((d) => ({ ...d, project: p.id, projectName: p.name })),
  );
}
export function saveItem(plan: Planning, item: Milestone | Decision): Planning {
  if ("state" in item) {
    const fresh = item.id === plan.nextDecision;
    return {
      ...plan,
      decisions: fresh
        ? [...plan.decisions, item]
        : plan.decisions.map((d) => (d.id === item.id ? item : d)),
      nextDecision: plan.nextDecision + Number(fresh),
    };
  }
  const fresh = item.id === plan.nextMilestone;
  return {
    ...plan,
    milestones: fresh
      ? [...plan.milestones, item]
      : plan.milestones.map((m) => (m.id === item.id ? item : m)),
    nextMilestone: plan.nextMilestone + Number(fresh),
  };
}
export function dropItem(plan: Planning, kind: "milestone" | "decision", id: number): Planning {
  return kind === "milestone"
    ? { ...plan, milestones: plan.milestones.filter((m) => m.id !== id) }
    : { ...plan, decisions: plan.decisions.filter((d) => d.id !== id) };
}
export function shiftPhase(plan: Planning, index: number, offset: -1 | 1) {
  const milestones = [...plan.milestones];
  if (!milestones[index + offset] || !milestones[index]) return plan;
  const [item] = milestones.splice(index, 1);
  milestones.splice(index + offset, 0, item);
  return { ...plan, milestones };
}
// Keep the planning records and all affected task references in the same versioned write.
function relink<T extends { milestone?: number; decision?: number }>(
  tasks: T[],
  planning: Planning,
): T[] {
  const milestones = new Set(planning.milestones.map((m) => m.id)),
    decisions = new Set(planning.decisions.map((d) => d.id));
  return tasks.map((t) => ({
    ...t,
    ...(t.milestone && !milestones.has(t.milestone) ? { milestone: 0 } : {}),
    ...(t.decision && !decisions.has(t.decision) ? { decision: 0 } : {}),
  }));
}
export function withPlanning(p: Project, planning: Planning): Project {
  return { ...p, planning, todos: relink(p.todos, planning) };
}
export function withSimulationPlanning(plan: Plan, planning: Planning): Plan {
  return { ...plan, ...planning, tasks: relink(plan.tasks, planning) };
}
