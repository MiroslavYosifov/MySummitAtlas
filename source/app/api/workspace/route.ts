import { identity } from "../../store";
import { readWorkspace, partition } from "../../workspace/data";
import { removeLabSchema, requestSchema } from "../../workspace/validation";
import { env } from "cloudflare:workers";
import { removeLabTree, saveEntry } from "../recovery/storage";
export const dynamic = "force-dynamic";
const result = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET() {
  const owner = await identity();
  if (!owner) return result({ error: "Влез отново с ChatGPT." }, 401);
  return result(await readWorkspace(owner));
}
export async function POST(req: Request) {
  const owner = await identity();
  if (!owner) return result({}, 401);
  if (
    req.headers.get("content-type") !== "application/json" ||
    (req.headers.has("origin") && req.headers.get("origin") !== new URL(req.url).origin)
  )
    return result({}, 403);
  const known = (await req.json().catch(() => null)) as {
    account?: string;
    versions: Record<string, number>;
    revision: number;
  } | null;
  if (!known || (await partition(owner)) !== known.account || !known.versions)
    return result({ full: await readWorkspace(owner) });
  const db = env.DB!;
  const rows = await db
    .prepare(
      "SELECT entry_key AS key,version,data FROM workspace_entries w WHERE owner=? AND NOT EXISTS (SELECT 1 FROM json_each(?) j WHERE j.key=w.entry_key AND j.value=w.version) ORDER BY updated",
    )
    .bind(owner, JSON.stringify(known.versions))
    .all<{ key: string; version: number; data: string | null }>();
  const plan = await db
    .prepare("SELECT data,revision FROM plans WHERE owner=? AND revision!=?")
    .bind(owner, known.revision)
    .first<{ data: string; revision: number }>();
  if (!rows.results.length && !plan)
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  return result({
    rows: rows.results.map((r) => ({
      ...r,
      data: r.data ? JSON.parse(r.data) : null,
    })),
    snapshot: plan ? { plan: JSON.parse(plan.data), revision: plan.revision } : undefined,
  });
}
export async function PUT(req: Request) {
  const owner = await identity();
  if (!owner) return result({ error: "Влез отново с ChatGPT." }, 401);
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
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
    const versions = await removeLabTree(env.DB!, owner, checked.data.key, checked.data.expected);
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
  const out = await saveEntry(env.DB!, owner, key, version, entry);
  return out
    ? result({ version: out.version, entry })
    : result(
        {
          error: "Записът вече е променен в друг раздел. Обнови данните и повтори промяната.",
        },
        409,
      );
}
