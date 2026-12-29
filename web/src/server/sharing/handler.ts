import { shareSchema, type ShareResponse } from "@/shared/contracts/sharing";
import type { SharedItem, PublicSimulation } from "@/shared/sharing";
import { size } from "@/shared/labs/types";
import { buildLabs } from "@/shared/labs/labTree";
import { materialize, simID, simProject, type Project } from "@/shared/workspace/model";
import { listCurrentSources } from "../labs/repository";
import { findPlan } from "../plan/repository";
import { findEntry, listTopicEntries } from "../workspace/repository";
import { deleteShare, findSharedItem, findShareToken, putShare } from "./repository";
import { writeWorkspace, type Database, type Session } from "../db/transaction";
import { bodyLimits, parseJson, readBody, trustedJson } from "../http/guard";
import { failure, json } from "../http/respond";

// Always select public fields from the authenticated owner's saved records.
// Never publish a workspace graph, AI chat, prior code version or personal exercise result.
async function snapshot(tx: Session, owner: string, key: string): Promise<SharedItem | null> {
  if (key.startsWith("project-")) {
    let project: Project;
    if (key === simID) {
      const row = await findPlan(tx, owner);
      if (!row || row.revision < 1) return null;
      project = simProject({ plan: JSON.parse(row.data), revision: row.revision }, false);
    } else {
      const row = await findEntry(tx, owner, key);
      if (!row?.data) return null;
      project = JSON.parse(row.data);
      if (project.kind !== "project" || project.id !== key) return null;
    }
    const { name, details, date, todos, planning } = project;
    return {
      kind: "project",
      name,
      details,
      date,
      tasks: todos.map(({ title, summary, status, priority, date, steps }) => ({
        title,
        summary,
        status,
        priority,
        date,
        steps: steps?.map(({ text, done }) => ({ text, done })),
      })),
      milestones:
        planning?.milestones.map(({ id, title, summary, date }) => ({ id, title, summary, date })) ?? [],
    };
  }
  const { items } = materialize("", await listTopicEntries(tx, owner, key));
  const labs = buildLabs(
    items,
    items.filter((e) => e.kind === "card"),
  );
  const topic = labs.byTopic.get(key);
  if (!topic) return null;
  const activities = labs.items(key);
  const ids = activities.map((c) => c.id);
  const canvases = await listCurrentSources(tx, owner, ids, 501);
  if (canvases.length > 500) throw new RangeError();
  const simulations: PublicSimulation[] = [];
  for (const c of activities) {
    simulations.push({
      name: c.name,
      details: c.details,
      canvases: canvases.flatMap((row) =>
        row.card === c.id && row.source ? [{ title: row.title, source: row.source }] : [],
      ),
    });
  }
  return {
    kind: "lab",
    name: topic.name,
    details: topic.details,
    simulations,
  };
}

export async function handleShare(req: Request, db: Database, identity: () => Promise<string | null>) {
  if (req.method !== "POST" || !trustedJson(req, { requireOrigin: true })) return failure("request_refused");
  const body = await readBody(req, bodyLimits.share);
  if (body === null) return failure("too_large");
  const parsed = shareSchema.safeParse(parseJson(body));
  if (!parsed.success) return failure("invalid_request");
  const a = parsed.data;
  if (a.op === "view") {
    const item = await findSharedItem(db, a.token);
    return item ? json(item) : failure("not_found");
  }
  const owner = await identity();
  if (!owner) return failure("sign_in_required");
  const key = a.target;
  return writeWorkspace(db, owner, async (tx) => {
    const token = await findShareToken(tx, owner, key);
    if (a.op === "status") return json({ token } satisfies ShareResponse);
    if (a.op === "revoke") {
      if (token !== a.token) return failure("conflict");
      await deleteShare(tx, owner, key);
      return json({ token: null } satisfies ShareResponse);
    }
    if (a.previous !== token) return failure("conflict");
    const item = await snapshot(tx, owner, key);
    if (!item) return failure("not_found");
    const data = JSON.stringify(item);
    if (size(data) > 3000000) return failure("too_large");
    const next = token ?? crypto.randomUUID();
    await putShare(tx, owner, key, next, data);
    return json({ token: next } satisfies ShareResponse);
  });
}
