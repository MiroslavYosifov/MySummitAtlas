export const plannerPath = "/#engineering/project-sim";

export function workspaceReturnTo(path: string | null) {
  if (!path?.startsWith("/#")) return "/";
  const hash = path.slice(1);
  const workspace = /^#[a-z]+(?:\/[a-z0-9-]{1,81})?$/;
  const project = /^#engineering\/project-[a-z0-9-]{1,73}~(?:tasks|roadmap|decisions|architecture|documentation)(?:~[a-z0-9-]{1,81})?$/;
  const topic = /^#labs\/topic-[a-z0-9-]{1,75}~(?:overview|simulation|exercise)$/;
  const canvas = /^#labs\/studio-[a-z0-9-]{1,81}~[a-f0-9-]{36}$/;
  const study = /^#learning\/[a-z][a-z0-9-]{0,80}~[a-z][a-z0-9-]{0,80}(?:~[a-z][a-z0-9-]{0,80})?$/;
  return [workspace, project, topic, canvas, study].some((route) => route.test(hash)) ? path : "/";
}
