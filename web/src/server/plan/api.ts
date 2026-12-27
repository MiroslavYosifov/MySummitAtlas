import { requestOrigin } from "../request-origin";
import { identity } from "../auth/session";
import { readPlan } from "./store";
import { schema } from "./schema";
import { savePlan } from "../recovery/storage";
import { getDb } from "../db";

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
export async function GET() {
  const owner = await identity();
  if (!owner) return json({ error: "Please sign in again." }, 401);
  return json(await readPlan(owner));
}
export async function PUT(req: Request) {
  const owner = await identity();
  if (!owner) return json({ error: "Please sign in again." }, 401);
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    (req.headers.has("origin") && req.headers.get("origin") !== requestOrigin(req)) ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return json({ error: "Invalid request." }, 403);
  const payload = await req.text();
  if (new TextEncoder().encode(payload).length > 1450000)
    return json({ error: "Plan size limit reached. Export a copy and shorten long notes." }, 413);
  const result = schema.safeParse(
    await Promise.resolve()
      .then(() => JSON.parse(payload))
      .catch(() => null),
  );
  if (!result.success)
    return json({ error: "Review the most recent changes. An entry exceeds its allowed range." }, 400);
  const { revision, plan } = result.data;
  const m = new Set(plan.milestones.map((p) => p.id)),
    d = new Set(plan.decisions.map((p) => p.id));
  if (
    plan.tasks.some((t) => (t.milestone && !m.has(t.milestone)) || (t.decision && !d.has(t.decision)))
  )
    return json({ error: "A linked record is missing." }, 400);
  const saved = await savePlan(getDb(), owner, revision, plan);
  if(saved==="invalid")return json({error:"invalid_reference"},422);
  return saved
    ? json(saved)
    : json(
        {
          error:
            "This plan changed in another tab. Export your copy before loading the latest version.",
        },
        409,
      );
}
