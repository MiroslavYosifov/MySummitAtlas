import type { Card, Graph } from "./catalog";
import { simID, type Project } from "./model";

export type ProjectRecordKind = "decision" | "doc";
export const isProjectRecord = (c: Card) => c.type === "decision" || c.type === "doc";
export function projectRecordOwner(c: Card, projects: Project[], graph: Graph) {
  // Existing library records did not have an owner field. Recover their project
  // from the existing graph, keeping unassigned records accessible in SimPlan.
  const explicit = projects.find((p) => p.id === c.projectId);
  if (explicit) return explicit;
  const linked = graph.pairs.flatMap(([a, b]) => a === c.id ? [b] : b === c.id ? [a] : []);
  return projects.find((p) => linked.includes(p.id)) ?? projects.find((p) => p.id === simID) ?? projects[0];
}
export const projectRecordTab = (kind: ProjectRecordKind) => kind === "decision" ? "architecture" : "documentation";
export function projectRecordPath(projectId: string, kind: ProjectRecordKind, id?: string) {
  return projectId + "~" + projectRecordTab(kind) + (id ? "~" + id : "");
}
export function projectRecords(cards: Card[], project: Project, projects: Project[], graph: Graph, kind: ProjectRecordKind) {
  return cards.filter((c) => c.type === kind && projectRecordOwner(c, projects, graph)?.id === project.id);
}
