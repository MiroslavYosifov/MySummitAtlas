import { readEntry, readStoredPlan } from "@/shared/workspace/model";
import { requestOrigin } from "../request-origin";
import { sql } from "drizzle-orm";
import { identity } from "../auth/session";
import { readWorkspace, partition } from "./read-workspace";
import { removeLabSchema, requestSchema } from "./validation";
import { getDb } from "../db";
import { removeLabTree, saveEntry } from "../recovery/storage";
const result = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET() {
  const owner = await identity();
  if (!owner) return result({ error: "Влез отново в MySummitAtlas." }, 401);
  return result(await readWorkspace(owner));
}
export async function POST(req: Request) {
  const owner = await identity();
  if (!owner) return result({}, 401);
  if (
    req.headers.get("content-type") !== "application/json" ||
    (req.headers.has("origin") && req.headers.get("origin") !== requestOrigin(req))
  )
    return result({}, 403);
  const known = (await req.json().catch(() => null)) as {
    account?: string;
    versions: Record<string, number>;
    revision: number;
  } | null;
  if (!known || (await partition(owner)) !== known.account || !known.versions ||
    typeof known.versions !== "object" || Array.isArray(known.versions) ||
    !Object.entries(known.versions).every(([key, version]) => !key.includes("\0") && Number.isSafeInteger(version)) ||
    !Number.isSafeInteger(known.revision))
    return result({ full: await readWorkspace(owner) });
  const db = getDb();
  const { rows } = await db.execute<{ key: string; version: number; updated: string; data: string | null }>(sql`
    SELECT entry_key AS key,version,data,updated FROM summit.workspace_entries w WHERE owner=${owner}
      AND NOT EXISTS (SELECT 1 FROM jsonb_each(${JSON.stringify(known.versions)}::jsonb) j
        WHERE j.key=w.entry_key AND j.value=to_jsonb(w.version))
    ORDER BY updated, entry_key
  `);
  const { rows: [plan] } = await db.execute<{ data: string; updated: string; revision: number }>(sql`
    SELECT data,revision,updated FROM summit.plans WHERE owner=${owner} AND revision<>${known.revision}
  `);
  if (!rows.length && !plan)
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  return result({
    rows: rows.map((r) => ({
      key: r.key, version: r.version, data: readEntry(r),
    })),
    snapshot: plan ? { plan: readStoredPlan(plan), revision: plan.revision } : undefined,
  });
}
export async function PUT(req: Request) {
  const owner = await identity();
  if (!owner) return result({ error: "Влез отново в MySummitAtlas." }, 401);
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    (req.headers.has("origin") && req.headers.get("origin") !== requestOrigin(req)) ||
    ["cross-site", "same-site"].includes(req.headers.get("sec-fetch-site") || "")
  )
    return result({ error: "Заявката е отказана." }, 403);
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > 1450000)
    return result(
      {
        error: "Записът е прекалено голям. Съкрати бележките или раздели проекта.",
      },
      413,
    );
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return result({ error: "Невалидни данни." }, 400);
  }
  if (parsed?.op === "removeLab") {
    const checked = removeLabSchema.safeParse(parsed);
    if (!checked.success) return result({ error: "Невалидни данни." }, 400);
    const versions = await removeLabTree(getDb(), owner, checked.data.key, checked.data.expected);
    return versions
      ? result({ versions })
      : result(
          {
            error: "Съдържанието е променено. Обнови данните и потвърди отново.",
          },
          409,
        );
  }
  const payload = requestSchema.safeParse(parsed);
  if (!payload.success) return result({ error: "Провери полетата и адресите и опитай пак." }, 400);
  const { key, version, entry } = payload.data;
  const out = await saveEntry(getDb(), owner, key, version, entry);
  if (out === "invalid") return result({error:"invalid_reference"},422);
  return out
    ? result(out)
    : result(
        {
          error: "Записът вече е променен в друг раздел. Обнови данните и повтори промяната.",
        },
        409,
      );
}
