import { findSharedItem, shareExists } from "../sharing/repository";
import { sharedAction, sharedPayload } from "../sharing/ai";
import { lessonAction, lessonPayload, parseLesson } from "./lesson";
import { bodyLimits, parseJson, readBody, trustedJson } from "../http/guard";
import { json } from "../http/respond";
import type { SQL } from "drizzle-orm";
import { monthTotals, reserveCost, settleCost } from "../ai/usage-repository";
import { writeWorkspace, type Database, type Session as SqlSession } from "../db/transaction";
import { eventStream, collect } from "./stream";
import { standard, allows } from "@/shared/labs/models";
import { remember } from "../recovery/repository";
import { findEntry } from "../workspace/repository";
import {
  canvasUnchanged,
  createCanvas,
  deleteCanvas,
  findCanvas,
  findCoverCanvas,
  findIdleHistory,
  listCanvases,
  updateCanvas,
  updateHistory,
} from "./repository";
import { sample } from "./sample";
import { defaults } from "@/shared/workspace/model";
import { parent, type Card } from "@/shared/workspace/catalog";
import {
  LIMIT,
  MEMBER_LIMIT,
  activeVersion,
  nextVersionNumber,
  type History,
  type LabCover,
  type Usage,
  type LabState,
} from "@/shared/labs/types";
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
type Settings = { DB?: Database; OPENAI_API_KEY?: string; LABS_OWNER_EMAIL?: string };
const fail = (error: string, status = 400) => json({ error }, status);
const conflict = () => fail("Платното е променено в друг раздел. Обнови го, преди да продължиш.", 409);
async function getCard(db: SqlSession, owner: string, id: string) {
  const found = await findEntry(db, owner, id);
  const card = found
    ? found.data
      ? JSON.parse(found.data)
      : null
    : defaults("").find((item) => item.id === id);
  return card?.kind === "card" && card.id === id && parent(card.type) === "labs" ? (card as Card) : null;
}

export async function handleLab(req: Request, user: Session, settings: Settings, send: typeof fetch = fetch) {
  if (!user?.userId) return fail("Влез отново в MySummitAtlas.", 401);
  const owner = user.userId;
  const db = settings.DB;
  if (!db) return fail("Липсва връзка с базата на Labs.", 503);
  const access = accessFor(user.email, settings.LABS_OWNER_EMAIL, !!settings.OPENAI_API_KEY?.trim());
  const limit =
    user.email?.trim() && user.email.trim().toLowerCase() === settings.LABS_OWNER_EMAIL?.trim().toLowerCase()
      ? LIMIT
      : MEMBER_LIMIT;
  const month = new Date().toISOString().slice(0, 7);
  const usage = async (): Promise<Usage> => ({ month, limit, ...(await monthTotals(db, owner, month)) });
  const load = (card: string, canvas: string) => findCanvas(db, { owner, card, canvas });
  const view = async (card: string, selected?: string | null) => {
    const rows = await listCanvases(db, owner, card);
    if (selected && !rows.some((r) => r.canvas === selected))
      return fail("Това платно вече не е налично в задачата. Отвори останалите платна.", 404);
    const id = selected || rows[0]?.canvas;
    const row = id ? await load(card, id) : null;
    const history: History = row ? JSON.parse(row.data) : { versions: [], turns: [] };
    delete history.cover;
    const active = row
      ? { canvas: row.canvas, title: row.title, revision: row.revision, ...history }
      : null;
    return json({
      card,
      items: rows,
      active,
      access,
      usage: access === "ready" || access === "no-key" ? await usage() : null,
    } satisfies LabState);
  };
  // The picture the user chose last, otherwise the one of the first visualization made in the lab.
  const cover = async (cards: string[]): Promise<LabCover> => {
    const found = await findCoverCanvas(db, owner, cards);
    const row = found && (await load(found.card, found.canvas));
    if (!row) return {};
    const history: History = JSON.parse(row.data);
    if (history.cover) return { image: history.cover.image };
    return { canvas: { ...found, revision: row.revision, source: lastSource(history) } };
  };
  const url = new URL(req.url);
  if (req.method === "GET") {
    if (url.searchParams.get("lesson") === "access")
      return json({ access, model: standard.model, usage: access === "ready" ? await usage() : null });
    if (url.searchParams.has("cover")) return json(await cover(url.searchParams.getAll("cover")));
    const id = cardKey.safeParse(url.searchParams.get("card"));
    if (!id.success || !(await getCard(db, owner, id.data)))
      return fail("Задачата не е намерена в Labs.", 404);
    return view(id.data, url.searchParams.get("canvas"));
  }
  if (req.method !== "POST" || !trustedJson(req)) return fail("Заявката е отказана.", 403);
  const raw = await readBody(req, bodyLimits.labs);
  if (raw === null) return fail("Платното е прекалено голямо.", 413);
  const input = parseJson(raw);
  if (input === undefined) return fail("Невалидни данни.");
  const check = action.or(lessonAction).or(sharedAction).safeParse(input);
  if (!check.success) return fail("Провери името, текста и размера на кода.");
  const a = check.data;
  if ((a.op === "send" || a.op === "check" || a.op === "lesson" || a.op === "shared") && access !== "ready")
    return fail(
      access === "no-key" ? "Свържи проекта с OpenAI, за да използваш чата." : "AI не е свързан.",
      403,
    );
  if (a.op === "check") {
    const status = await checkModel(settings.OPENAI_API_KEY!, send, a.model);
    return json({ status });
  }
  const now = Date.now();
  // All AI actions share the same per-account reservation and idempotency checks.
  const paid = async (
    request: string,
    { body, reserve }: { body: string; reserve: number },
    stream: boolean,
    eligible: SQL | undefined,
    finish: (
      data: unknown,
      settle: (tx: SqlSession, cost: number | null) => Promise<unknown>,
    ) => Promise<Response>,
  ) => {
    const hold = { owner, month, request };
    const held = await writeWorkspace(db, owner, (tx) =>
      reserveCost(tx, hold, { cost: reserve, limit, now, eligible }),
    );
    if (!held) {
      const u = await usage();
      if (u.held + u.spent + reserve > limit)
        return fail("Оставащият лимит за Labs е недостатъчен за тази заявка. Опитай по-кратък въпрос.", 429);
      return fail(
        "Има активна заявка, повторно изпращане или по-нова версия. Изчакай и обнови платното.",
        409,
      );
    }
    const settle = (tx: SqlSession, cost: number | null) => settleCost(tx, hold, cost);
    const generate = async (push: (s: string) => void, signal: AbortSignal) => {
      let response: Response, data: unknown;
      try {
        response = await send("https://api.openai.com/v1/responses", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + settings.OPENAI_API_KEY!.trim(),
            "X-Client-Request-Id": request,
          },
          body,
          signal: AbortSignal.any([signal, req.signal, AbortSignal.timeout(145_000)]),
          redirect: "error",
        });
        data =
          response.ok && stream && response.headers.get("content-type")?.includes("text/event-stream")
            ? await collect(response, push)
            : await response.json().catch(() => null);
      } catch {
        // The provider may already have processed the call. Don't retry or assume zero cost.
        await settle(db, null);
        return fail(
          "Връзката с OpenAI прекъсна. Заделеният разход остава в лимита до края на месеца. Провери API Usage.",
          504,
        );
      }
      if (!response.ok) {
        const code = (data as { error?: { code?: unknown } } | null)?.error?.code;
        await settle(db, response.status >= 500 || response.status === 408 ? null : 0);
        return fail(
          apiError(response.status, typeof code === "string" ? code : undefined),
          response.status === 429 ? 429 : 502,
        );
      }

      return finish(data, settle);
    };
    return stream ? eventStream(generate) : generate(() => {}, req.signal);
  };
  if (a.op === "shared") {
    const item = await findSharedItem(db, a.token);
    const payload = item && sharedPayload(item, a);
    if (!payload) return fail("Линкът не е активен.", 404);
    // Charge the viewer, never the publisher. No workspace or canvas writes.
    return paid(a.request, payload, false, shareExists(a.token), async (data, settle) => {
      const { history } = payload;
      const { cost, error } = parseGeneration(data, history, a.prompt, a.mode);
      await settle(db, cost);
      if (error) return fail(error, 502);
      const turn = history.turns.at(-1)!;
      return json({
        reply: turn.reply,
        source: turn.version ? lastSource(history) : undefined,
        usage: await usage(),
      });
    });
  }
  if (a.op === "lesson") {
    return paid(a.request, lessonPayload(a), false, undefined, async (data, settle) => {
      const parsed = parseLesson(data, a);
      await settle(db, parsed.cost);
      return parsed.result ? json(parsed.result) : fail(parsed.error!, 502);
    });
  }
  const card = await getCard(db, owner, a.card);
  if (!card) return fail("Задачата не е намерена в Labs.", 404);
  const key = { owner, card: a.card, canvas: a.canvas };

  if (a.op === "create") {
    if (a.revision !== 0) return conflict();
    const initial: History = { turns: [], versions: [] };
    if (a.example) append(initial, sample, "Пример");
    const created = await writeWorkspace(db, owner, async (tx) => {
      if (!(await getCard(tx, owner, a.card))) return false;
      return createCanvas(tx, key, a.title, initial, now);
    });
    if (!created) return fail("Неуспешно създаване. Лимитът е 12 платна на задача.", 409);
    return view(a.card, a.canvas);
  }
  if (a.op === "cover") {
    // The picture is not part of the visualization's history, so its revision stays the same.
    const saved = await writeWorkspace(db, owner, async (tx) => {
      const history = await findIdleHistory(tx, key, a.revision, now);
      if (!history) return false;
      // A picture made in the background never replaces one that is already there.
      if (a.auto && history.cover) return true;
      history.cover = { image: a.image, picked: a.auto ? undefined : now };
      await updateHistory(tx, key, history);
      return true;
    });
    return saved ? view(a.card, a.canvas) : conflict();
  }
  const row = await load(a.card, a.canvas);
  if (!row || row.revision !== a.revision) return conflict();
  const h: History = JSON.parse(row.data);

  if (a.op === "remove") {
    const removed = await writeWorkspace(db, owner, async (tx) => {
      if (!(await deleteCanvas(tx, key, a.revision, now))) return false;
      await remember(tx, owner, "canvas", a.card, row.title, {
        card: a.card,
        canvas: a.canvas,
        title: row.title,
        ...h,
      });
      return true;
    });
    return removed ? view(a.card) : conflict();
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
  const save = (tx: SqlSession, whenIdle: boolean) =>
    updateCanvas(tx, key, a.revision, { title: a.op === "rename" ? a.title : row.title, history: h, whenIdle });
  if (a.op !== "send") {
    const saved = await writeWorkspace(db, owner, (tx) => save(tx, true));
    return saved ? view(a.card, a.canvas) : conflict();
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
  return paid(
    a.request,
    { body, reserve },
    !!a.stream,
    canvasUnchanged(key, a.revision),
    async (data, settle) => {
      const { cost, error } = parseGeneration(data, h, a.prompt, a.mode, options);
      if (error) {
        await settle(db, cost);
        return fail(error, 502);
      }
      const saved = await writeWorkspace(db, owner, async (tx) => {
        const updated = await save(tx, false);
        await settle(tx, cost);
        return updated;
      });
      return saved ? view(a.card, a.canvas) : conflict();
    },
  );
}
