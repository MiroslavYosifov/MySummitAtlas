import { readEntry, readStoredPlan } from "@/shared/workspace/model";
import {
  removeLabSchema, requestSchema, syncSchema,
  type RemoveLabResponse, type SaveResponse, type SyncResponse,
} from "@/shared/contracts/workspace";
import { bodyLimits, parseJson, readBody, trustedJson } from "../http/guard";
import { failure, json, noContent } from "../http/respond";
import { requestOwner } from "../auth/session";
import { readWorkspace, partition } from "./read-workspace";
import { getDb } from "../db";
import { findChangedPlan } from "../plan/repository";
import { listChangedEntries } from "./repository";
import { removeLabTree, saveEntry } from "./service";
export async function GET(req: Request) {
  const owner = await requestOwner(req);
  if (!owner) return failure("sign_in_required", "Влез отново в MySummitAtlas.");
  return json(await readWorkspace(owner));
}
export async function POST(req: Request) {
  if (!trustedJson(req)) return failure("request_refused");
  const owner = await requestOwner(req);
  if (!owner) return failure("sign_in_required");
  const body = await readBody(req, bodyLimits.record);
  if (body === null) return failure("too_large");
  const { success, data: known } = syncSchema.safeParse(parseJson(body));
  // A page that is out of step, or signed in to another account, starts again from everything.
  if (!success || (await partition(owner)) !== known.account)
    return json({ full: await readWorkspace(owner) } satisfies SyncResponse);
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
  } satisfies SyncResponse);
}
export async function PUT(req: Request) {
  if (!trustedJson(req)) return failure("request_refused", "Заявката е отказана.");
  const owner = await requestOwner(req);
  if (!owner) return failure("sign_in_required", "Влез отново в MySummitAtlas.");
  const raw = await readBody(req, bodyLimits.record);
  if (raw === null)
    return failure("too_large", "Записът е прекалено голям. Съкрати бележките или раздели проекта.");
  const parsed = parseJson(raw);
  if (parsed === undefined) return failure("invalid_request", "Невалидни данни.");
  if ((parsed as { op?: unknown } | null)?.op === "removeLab") {
    const checked = removeLabSchema.safeParse(parsed);
    if (!checked.success) return failure("invalid_request", "Невалидни данни.");
    const versions = await removeLabTree(getDb(), owner, checked.data.key, checked.data.expected);
    return versions
      ? json({ versions } satisfies RemoveLabResponse)
      : failure("conflict", "Съдържанието е променено. Обнови данните и потвърди отново.");
  }
  const payload = requestSchema.safeParse(parsed);
  if (!payload.success) return failure("invalid_request", "Провери полетата и адресите и опитай пак.");
  const { key, version, entry } = payload.data;
  const out = await saveEntry(getDb(), owner, key, version, entry);
  if (out === "invalid") return failure("invalid_reference", "invalid_reference");
  return out
    ? json(out satisfies SaveResponse)
    : failure("conflict", "Записът вече е променен в друг раздел. Обнови данните и повтори промяната.");
}
