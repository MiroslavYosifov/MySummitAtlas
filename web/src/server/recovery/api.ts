import { bodyLimits, parseJson, readBody, trustedJson } from "../http/guard";
import { json, privateHeaders } from "../http/respond";
import { getDb } from "../db";
import { authClient, identity } from "../auth/session";
import { readWorkspace } from "../workspace/read-workspace";
import { listAllCanvases } from "../labs/repository";
import { restore } from "./archive";
import { findMemory, forgetMemory, listMemories, putDraft, stamp } from "./repository";
import { size } from "@/shared/labs/types";
import { MAX_ARCHIVE_BYTES } from "@/shared/archive-limits";
const archiveBucket = "summit-recovery";
const archiveId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

function streamedBackup(metadata: object, workspace: unknown[], canvases: unknown[]) {
  function* chunks() {
    yield JSON.stringify(metadata).slice(0, -1) + ',"workspace":[';
    for (const [index, entry] of workspace.entries()) yield (index ? "," : "") + JSON.stringify(entry);
    yield '],"canvases":[';
    for (const [index, canvas] of canvases.entries()) yield (index ? "," : "") + JSON.stringify(canvas);
    yield "]}";
  }
  const encoder = new TextEncoder();
  const stream = chunks();
  return new Response(new ReadableStream<Uint8Array>({
    pull(controller) {
      const { done, value } = stream.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(value));
    },
  }), {
    headers: { ...privateHeaders, "Content-Type": "application/json" },
  });
}

export async function GET(req: Request) {
  const owner = await identity();
  if (!owner) return json({}, 401);
  const db = getDb();
  const p = new URL(req.url).searchParams;
  if (p.has("backup")) {
    const version = await stamp(db, owner);
    const w = await readWorkspace(owner);
    const canvases = await listAllCanvases(db, owner);
    if (version !== (await stamp(db, owner))) return json({}, 409);
    return streamedBackup(
      { stamp: version, format: "Summit-2", simPlan: w.snapshot.revision ? w.snapshot.plan : undefined },
      w.library.items,
      canvases.map(({ data, ...c }) => ({ ...c, ...JSON.parse(data) })),
    );
  }
  if (p.has("id")) {
    const id = p.get("id")!;
    if (id.includes("\0")) return json(null);
    return json(await findMemory(db, owner, id));
  }
  const ref = p.get("versions");
  if (ref?.includes("\0")) return json([]);
  return json(await listMemories(db, owner, ref));
}

async function applyRestore(owner: string, archive: unknown, version: string, replace: boolean) {
  const w = await readWorkspace(owner);
  const count = await restore(getDb(), owner, archive, version, replace, w.library.items.map((entry) => entry.id));
  return typeof count === "number"
    ? json({ count })
    : json({ error: count }, count === "invalid" ? 400 : 409);
}

export async function POST(req: Request) {
  if (!trustedJson(req)) return json({}, 403);
  const owner = await identity();
  if (!owner) return json({}, 401);
  const text = await readBody(req, MAX_ARCHIVE_BYTES);
  if (text === null) return json({}, 413);
  // Every branch below checks the fields it uses.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const a = parseJson(text) as any;
  if (a?.op === "restore" && typeof a.stamp === "string") {
    return applyRestore(owner, a.archive, a.stamp, a.replace === true);
  }
  if (a?.op === "stageArchive" || a?.op === "restoreArchive" || a?.op === "discardArchive") {
    const auth = await authClient();
    if (!auth) return json({}, 401);
    const storage = auth.storage.from(archiveBucket);
    if (a.op === "stageArchive") {
      // Remove abandoned uploads whose signed URLs have already expired.
      const { data: uploads } = await storage.list(owner, { limit: 50, sortBy: { column: "created_at", order: "asc" } });
      const cutoff = Date.now() - 3 * 60 * 60 * 1000;
      const expired = uploads?.filter((item) => item.created_at && Date.parse(item.created_at) < cutoff);
      if (expired?.length) await storage.remove(expired.map((item) => `${owner}/${item.name}`));

      const id = crypto.randomUUID();
      const { data, error } = await storage.createSignedUploadUrl(`${owner}/${id}.json`);
      return error ? json({}, 503) : json({ id, url: data.signedUrl });
    }
    if (typeof a.id !== "string" || !archiveId.test(a.id)) return json({}, 400);
    const path = `${owner}/${a.id}.json`;
    if (a.op === "discardArchive") {
      const { error } = await storage.remove([path]);
      return error ? json({}, 503) : json({});
    }
    if (typeof a.stamp !== "string") return json({}, 400);
    try {
      const { data, error } = await storage.download(path);
      if (error) return json({}, 400);
      if (data.size > MAX_ARCHIVE_BYTES) return json({}, 413);
      const archive = await data.text().then(JSON.parse).catch(() => null);
      return await applyRestore(owner, archive, a.stamp, a.replace === true);
    } finally {
      await storage.remove([path]).catch(() => {});
    }
  }
  if (typeof a?.id !== "string" || a.id.length > 200 || a.id.includes("\0")) return json({}, 400);
  const db = getDb();
  if (a.op === "forget") {
    await forgetMemory(db, owner, a.id);
    return json({});
  }
  if (a.op === "draft" && /^draft-[a-z0-9:-]+$/.test(a.id) && size(text) < bodyLimits.record && a.data != null) {
    await putDraft(db, owner, a.id, a.data);
    return json({});
  }
  return json({}, 400);
}
