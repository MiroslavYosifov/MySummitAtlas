export const plannerPath = "/#engineering/project-sim";

export function legacyLocation(request: Request) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const { pathname, search, searchParams } = new URL(request.url);
  const oldWorkspace = /^\/workspace\/?$/.test(pathname);
  const oldPlanner = /^\/simulator-editor\/?$/.test(pathname);
  if (!oldWorkspace && !oldPlanner && pathname !== "/") return null;
  const task = searchParams.get("task");
  const decision = searchParams.get("decision");
  const view = searchParams.get("view");
  if (task && /^\d+$/.test(task)) return plannerPath + "~tasks~" + task;
  if (decision && /^\d+$/.test(decision)) return plannerPath + "~decisions~" + decision;
  if (view === "roadmap" || view === "decisions") return plannerPath + "~" + view;
  if (oldPlanner || view === "lab") return plannerPath;
  return oldWorkspace ? "/" + search : null;
}
