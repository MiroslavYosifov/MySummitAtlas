import { eventStream, collect } from "./stream";
import { standard, allows } from "../../workspace/studio/models";
import { remember } from "../recovery/storage";
import { sample } from "../../workspace/studio/sample";
import { defaults } from "../../workspace/model";
import { parent, type Card } from "../../workspace/catalog";
import {
  LIMIT,
  activeVersion,
  nextVersionNumber,
  size,
  type CanvasItem,
  type History,
  type Usage,
  type LabState,
} from "../../workspace/studio/types";
import {
  action,
  accessFor,
  cardKey,
  append,
  apiError,
  checkModel,
  makePayload,
  lastSource,
  parseGeneration,
} from "./ai";

type Session = { userId: string; email: string } | null;
type Settings = { DB?: D1Database; OPENAI_API_KEY?: string; LABS_OWNER_EMAIL?: string };
type Row = CanvasItem & { data: string };
const result = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const fail = (error: string, status = 400) => result({ error }, status);
const conflict = () => fail("Платното е променено в друг раздел. Обнови го, преди да продължиш.", 409);
const recent = 180_000;
async function getCard(db: D1Database, owner: string, id: string) {
  const found = await db
    .prepare("SELECT data FROM workspace_entries WHERE owner=? AND entry_key=?")
    .bind(owner, id)
    .first<{ data: string | null }>();
  const card = found
    ? found.data
      ? JSON.parse(found.data)
      : null
    : defaults("").find((item) => item.id === id);
  return card?.kind === "card" && card.id === id && parent(card.type) === "labs"
    ? (card as Card)
    : null;
}

export async function handleLab(
  req: Request,
  user: Session,
  settings: Settings,
  send: typeof fetch = fetch,
) {
  if (!user?.userId) return fail("Влез отново с ChatGPT.", 401);
  const owner = user.userId;
  const db = settings.DB;
  if (!db) return fail("Липсва връзка с базата на Labs.", 503);
  const access = accessFor(user.email, settings.LABS_OWNER_EMAIL, !!settings.OPENAI_API_KEY?.trim());
  const month = new Date().toISOString().slice(0, 7);
  const usage = async (): Promise<Usage> => {
    const totals = await db
      .prepare(
        `SELECT COALESCE(SUM(CASE WHEN state='done' THEN cost ELSE 0 END),0) AS spent,
      COALESCE(SUM(CASE WHEN state!='done' THEN cost ELSE 0 END),0) AS held
      FROM lab_usage WHERE owner=? AND month=?`,
      )
      .bind(owner, month)
      .first<{ spent: number; held: number }>();
    return { month, spent: totals?.spent || 0, held: totals?.held || 0 };
  };
  const load = (card: string, id: string) =>
    db
      .prepare(
        "SELECT canvas,title,revision,data FROM lab_canvases WHERE owner=? AND card=? AND canvas=?",
      )
      .bind(owner, card, id)
      .first<Row>();
  const view = async (card: string, selected?: string | null) => {
    const rows = await db
      .prepare(
        "SELECT canvas,title,revision FROM lab_canvases WHERE owner=? AND card=? ORDER BY updated DESC, canvas LIMIT 12",
      )
      .bind(owner, card)
      .all<CanvasItem>();
    if (selected && !rows.results.some((r) => r.canvas === selected))
      return fail("Това платно вече не е налично в задачата. Отвори останалите платна.", 404);
    const id = selected || rows.results[0]?.canvas;
    const row = id ? await load(card, id) : null;
    const active = row
      ? { canvas: row.canvas, title: row.title, revision: row.revision, ...JSON.parse(row.data) }
      : null;
    return result({
      card,
      items: rows.results,
      active,
      access,
      usage: access === "ready" || access === "no-key" ? await usage() : null,
    } satisfies LabState);
  };
  const url = new URL(req.url);
  if (req.method === "GET") {
    const id = cardKey.safeParse(url.searchParams.get("card"));
    if (!id.success || !(await getCard(db, owner, id.data)))
      return fail("Задачата не е намерена в Labs.", 404);
    return view(id.data, url.searchParams.get("canvas"));
  }
  if (
    req.method !== "POST" ||
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    (req.headers.has("origin") && req.headers.get("origin") !== url.origin) ||
    (req.headers.has("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin")
  )
    return fail("Заявката е отказана.", 403);
  if (Number(req.headers.get("content-length")) > 1100000)
    return fail("Заявката е прекалено голяма.", 413);
  const raw = await req.text();
  if (size(raw) > 1100000) return fail("Платното е прекалено голямо.", 413);
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return fail("Невалидни данни.");
  }
  const check = action.safeParse(input);
  if (!check.success) return fail("Провери името, текста и размера на кода.");
  const a = check.data;
  if ((a.op === "send" || a.op === "check") && access !== "ready")
    return fail(
      access === "no-key"
        ? "Свържи проекта с OpenAI, за да използваш чата."
        : "Чатът е достъпен само за собственика на Summit.",
      403,
    );
  if (a.op === "check") {
    const status = await checkModel(settings.OPENAI_API_KEY!, send, a.model);
    return result({ status });
  }
  const card = await getCard(db, owner, a.card);
  if (!card) return fail("Задачата не е намерена в Labs.", 404);
  const key = [owner, a.card, a.canvas];
  const now = Date.now();
  if (a.op === "create") {
    if (a.revision !== 0) return conflict();
    const initial: History = { turns: [], versions: [] };
    if (a.example) append(initial, sample, "Пример");
    const out = await db
      .prepare(
        `INSERT OR IGNORE INTO lab_canvases (owner,card,canvas,title,revision,data,updated)
      SELECT ?,?,?,?,1,?,? WHERE (SELECT COUNT(*) FROM lab_canvases WHERE owner=? AND card=?) < 12`,
      )
      .bind(...key, a.title, JSON.stringify(initial), now, owner, a.card)
      .run();
    if (!out.meta.changes) return fail("Неуспешно създаване. Лимитът е 12 платна на задача.", 409);
    return view(a.card, a.canvas);
  }
  const row = await load(a.card, a.canvas);
  if (!row || row.revision !== a.revision) return conflict();
  const h: History = JSON.parse(row.data);
  const idle = `NOT EXISTS(SELECT 1 FROM lab_usage WHERE owner=? AND state='pending' AND started>?)`;
  if (a.op === "remove") {
    const cond = "owner=? AND card=? AND canvas=? AND revision=? AND " + idle;
    const args = [...key, a.revision, owner, now - recent];
    const out = await db.batch([
      remember(
        db,
        owner,
        "canvas",
        a.card,
        row.title,
        { card: a.card, canvas: a.canvas, title: row.title, ...h },
        ["EXISTS (SELECT 1 FROM lab_canvases WHERE " + cond + ")", ...args],
      ),
      db.prepare("DELETE FROM lab_canvases WHERE " + cond).bind(...args),
    ]);
    return out[1].meta.changes ? view(a.card) : conflict();
  }
  if (a.op === "save") append(h, a.source, "Ръчна редакция");
  if (a.op === "restore" || a.op === "selectVersion" || a.op === "deleteVersion") {
    const version = h.versions.find((v) => v.n === a.n);
    if (!version) return fail("Тази версия вече не е налична.", 404);
    // Keep the high-water mark even if the user deletes the last-created version.
    h.nextVersion = nextVersionNumber(h);
    if (a.op === "deleteVersion") {
      const current = activeVersion(h)?.n;
      if (current === a.n) return fail("Избери друга текуща версия, преди да изтриеш тази.", 409);
      h.currentVersion = current;
      h.versions = h.versions.filter((v) => v.n !== a.n);
    } else {
      h.currentVersion = a.n;
    }
  }
  // Optimistic version checks and an atomic spend reservation also cover parallel browser tabs.
  const save = (unlocked: boolean) => {
    const sql =
      `UPDATE lab_canvases SET data=?,title=?,revision=revision+1,updated=?
      WHERE owner=? AND card=? AND canvas=? AND revision=?` + (unlocked ? " AND " + idle : "");
    return db
      .prepare(sql)
      .bind(
        JSON.stringify(h),
        a.op === "rename" ? a.title : row.title,
        Date.now(),
        ...key,
        a.revision,
        ...(unlocked ? [owner, now - recent] : []),
      );
  };
  if (a.op !== "send") {
    const out = await save(true).run();
    return out.meta.changes ? view(a.card, a.canvas) : conflict();
  }
  const options = {
    ...a,
    model: a.model || standard.model,
    effort: a.effort || standard.effort,
    patch: a.patch || !!a.selection,
  };
  if (!allows(options.model, options.effort)) return fail("Избери друга степен на разсъждение.");
  const code = lastSource(h);
  if (
    a.selection &&
    (!code.includes(a.selection) ||
      (a.mode === "edit" && code.indexOf(a.selection) !== code.lastIndexOf(a.selection)))
  )
    return fail("Избери уникален откъс от запазения код.");
  const { body, reserve } = makePayload(card, row.title, h, a.prompt, a.mode, options);
  const hold = await db
    .prepare(
      `INSERT OR IGNORE INTO lab_usage (owner,month,request,started,state,cost)
    SELECT ?,?,?,?,'pending',? WHERE
    (SELECT COALESCE(SUM(cost),0) FROM lab_usage WHERE owner=? AND month=?) + ? <= ?
    AND ${idle} AND EXISTS(SELECT 1 FROM lab_canvases WHERE owner=? AND card=? AND canvas=? AND revision=?)`,
    )
    .bind(
      owner,
      month,
      a.request,
      now,
      reserve,
      owner,
      month,
      reserve,
      LIMIT,
      owner,
      now - recent,
      ...key,
      a.revision,
    )
    .run();
  if (!hold.meta.changes) {
    const u = await usage();
    if (u.held + u.spent + reserve > LIMIT)
      return fail(
        "Оставащият лимит за Labs е недостатъчен за тази заявка. Опитай по-кратък въпрос.",
        429,
      );
    return fail(
      "Има активна заявка, повторно изпращане или по-нова версия. Изчакай и обнови платното.",
      409,
    );
  }
  const settle = (cost: number | null) =>
    db
      .prepare("UPDATE lab_usage SET state=?,cost=? WHERE owner=? AND month=? AND request=?")
      .bind(cost === null ? "unknown" : "done", cost ?? reserve, owner, month, a.request);
  const generate = async (push: (s: string) => void, signal: AbortSignal) => {
    let response: Response, data: unknown;
    try {
      response = await send("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + settings.OPENAI_API_KEY!.trim(),
          "X-Client-Request-Id": a.request,
        },
        body,
        signal: AbortSignal.any([signal, req.signal, AbortSignal.timeout(145_000)]),
        redirect: "error",
      });
      data =
        response.ok && a.stream && response.headers.get("content-type")?.includes("text/event-stream")
          ? await collect(response, push)
          : await response.json().catch(() => null);
    } catch {
      // The provider may already have processed the call. Don't retry or assume zero cost.
      await settle(null).run();
      return fail(
        "Връзката с OpenAI прекъсна. Заделеният разход остава в лимита до края на месеца. Провери API Usage.",
        504,
      );
    }
    if (!response.ok) {
      const code = (data as { error?: { code?: unknown } } | null)?.error?.code;
      await settle(response.status >= 500 || response.status === 408 ? null : 0).run();
      return fail(
        apiError(response.status, typeof code === "string" ? code : undefined),
        response.status === 429 ? 429 : 502,
      );
    }
    const { cost, error } = parseGeneration(data, h, a.prompt, a.mode, options);
    if (error) {
      await settle(cost).run();
      return fail(error, 502);
    }
    const writes = await db.batch([save(false), settle(cost)]);
    return writes[0].meta.changes ? view(a.card, a.canvas) : conflict();
  };
  return a.stream ? eventStream(generate) : generate(() => {}, req.signal);
}
