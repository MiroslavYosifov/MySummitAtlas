export const plannerPath = "/#engineering/project-sim";

export function workspaceReturnTo(path: string | null) {
  if (!path?.startsWith("/#")) return "/";
  const hash = path.slice(1);
  const workspace = /^#[a-z]+(?:\/[a-z0-9-]{1,81})?$/;
  const project = /^#engineering\/project-[a-z0-9-]{1,73}~(?:tasks|roadmap|decisions|architecture|documentation)(?:~[a-z0-9-]{1,81})?$/;
  const topic = /^#labs\/topic-[a-z0-9-]{1,75}~(?:simulation|exercise)$/;
  const canvas = /^#labs\/studio-[a-z0-9-]{1,81}~[a-f0-9-]{36}$/;
  const study = /^#learning\/[a-z][a-z0-9-]{0,80}~[a-z][a-z0-9-]{0,80}(?:~[a-z][a-z0-9-]{0,80})?$/;
  return [workspace, project, topic, canvas, study].some((route) => route.test(hash)) ? path : "/";
}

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
