import { readEntry, readStoredPlan } from "@/shared/workspace/model";
import { bodyLimits, parseJson, readBody, trustedJson } from "../http/guard";
import { json, noContent } from "../http/respond";
import { identity } from "../auth/session";
import { readWorkspace, partition } from "./read-workspace";
import { removeLabSchema, requestSchema } from "./validation";
import { getDb } from "../db";
import { findChangedPlan } from "../plan/repository";
import { listChangedEntries } from "./repository";
import { removeLabTree, saveEntry } from "./service";
export async function GET() {
  const owner = await identity();
  if (!owner) return json({ error: "Влез отново в MySummitAtlas." }, 401);
  return json(await readWorkspace(owner));
}
export async function POST(req: Request) {
  if (!trustedJson(req)) return json({}, 403);
  const owner = await identity();
  if (!owner) return json({}, 401);
  const body = await readBody(req, bodyLimits.record);
  if (body === null) return json({}, 413);
  const known = (parseJson(body) ?? null) as {
    account?: string;
    versions: Record<string, number>;
    revision: number;
  } | null;
  if (!known || (await partition(owner)) !== known.account || !known.versions ||
    typeof known.versions !== "object" || Array.isArray(known.versions) ||
    !Object.entries(known.versions).every(([key, version]) => !key.includes("\0") && Number.isSafeInteger(version)) ||
    !Number.isSafeInteger(known.revision))
    return json({ full: await readWorkspace(owner) });
  const db = getDb();
  const [rows, plan] = await Promise.all([
    listChangedEntries(db, owner, known.versions),
    findChangedPlan(db, owner, known.revision),
  ]);
  if (!rows.length && !plan)
    return noContent();
  return json({
    rows: rows.map((r) => ({
      key: r.key, version: r.version, data: readEntry(r),
    })),
    snapshot: plan ? { plan: readStoredPlan(plan), revision: plan.revision } : undefined,
  });
}
export async function PUT(req: Request) {
  if (!trustedJson(req)) return json({ error: "Заявката е отказана." }, 403);
  const owner = await identity();
  if (!owner) return json({ error: "Влез отново в MySummitAtlas." }, 401);
  const raw = await readBody(req, bodyLimits.record);
  if (raw === null)
    return json({ error: "Записът е прекалено голям. Съкрати бележките или раздели проекта." }, 413);
  const parsed = parseJson(raw);
  if (parsed === undefined) return json({ error: "Невалидни данни." }, 400);
  if ((parsed as { op?: unknown } | null)?.op === "removeLab") {
    const checked = removeLabSchema.safeParse(parsed);
    if (!checked.success) return json({ error: "Невалидни данни." }, 400);
    const versions = await removeLabTree(getDb(), owner, checked.data.key, checked.data.expected);
    return versions
      ? json({ versions })
      : json(
          {
            error: "Съдържанието е променено. Обнови данните и потвърди отново.",
          },
          409,
        );
  }
  const payload = requestSchema.safeParse(parsed);
  if (!payload.success) return json({ error: "Провери полетата и адресите и опитай пак." }, 400);
  const { key, version, entry } = payload.data;
  const out = await saveEntry(getDb(), owner, key, version, entry);
  if (out === "invalid") return json({error:"invalid_reference"},422);
  return out
    ? json(out)
    : json(
        {
          error: "Записът вече е променен в друг раздел. Обнови данните и повтори промяната.",
        },
        409,
      );
}
