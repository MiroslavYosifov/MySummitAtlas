import { sql } from "drizzle-orm";
import type { CanvasItem, CanvasSummary, History } from "@/shared/labs/types";
import { idle } from "../ai/usage-repository";
import type { Session } from "../db/transaction";

export type CanvasKey = { owner: string; card: string; canvas: string };
export type CanvasRow = CanvasItem & { data: string };
export const canvasLimit = 12;

const at = ({ owner, card, canvas }: CanvasKey) => sql`owner=${owner} AND card=${card} AND canvas=${canvas}`;
const ids = (list: string[]) => sql`(SELECT jsonb_array_elements_text(${JSON.stringify(list)}::jsonb))`;

export async function findCanvas(db: Session, key: CanvasKey): Promise<CanvasRow | undefined> {
  const { rows } = await db.execute<CanvasRow>(sql`
    SELECT canvas,title,revision,data FROM summit.lab_canvases WHERE ${at(key)}
  `);
  return rows[0];
}

/** The canvas history, only at the expected revision and while no AI request is running. */
export async function findIdleHistory(tx: Session, key: CanvasKey, revision: number, now: number) {
  const { rows } = await tx.execute<{ data: string }>(sql`
    SELECT data FROM summit.lab_canvases WHERE ${at(key)} AND revision=${revision} AND ${idle(key.owner, now)}
  `);
  return rows[0] ? (JSON.parse(rows[0].data) as History) : null;
}

export async function listCanvases(db: Session, owner: string, card: string) {
  const { rows } = await db.execute<CanvasSummary>(sql`
    SELECT canvas,title,revision,
      COALESCE(json_array_length(data::json->'versions'),0) AS count,
      COALESCE(data::json->>'currentVersion',data::json->'versions'->-1->>'n')::integer AS current
    FROM summit.lab_canvases
    WHERE owner=${owner} AND card=${card} ORDER BY updated DESC, canvas LIMIT ${canvasLimit}
  `);
  return rows;
}

/** The canvas whose picture was chosen last, otherwise the one with the oldest visualization. */
export async function findCoverCanvas(db: Session, owner: string, cards: string[]) {
  const { rows } = await db.execute<{ card: string; canvas: string }>(sql`
    SELECT card,canvas FROM summit.lab_canvases
    WHERE owner=${owner} AND card IN ${ids(cards)}
      AND json_array_length(data::json->'versions')>0
    ORDER BY (data::json->'cover'->>'picked')::bigint DESC NULLS LAST,
      (data::json->'versions'->0->>'time')::bigint, canvas LIMIT 1
  `);
  return rows[0];
}

/** The code currently shown in each canvas, without its history. */
export async function listCurrentSources(db: Session, owner: string, cards: string[], limit: number) {
  const { rows } = await db.execute<{ card: string; title: string; source: string | null }>(sql`
    SELECT card,title,COALESCE(
      (SELECT v->>'source' FROM jsonb_array_elements(data::jsonb->'versions') v WHERE v->'n'=data::jsonb->'currentVersion' LIMIT 1),
      data::jsonb->'versions'->-1->>'source'
    ) AS source
    FROM summit.lab_canvases WHERE owner=${owner} AND card IN ${ids(cards)}
    ORDER BY updated DESC,canvas LIMIT ${limit}
  `);
  return rows;
}

export async function listAllCanvases(db: Session, owner: string) {
  const { rows } = await db.execute<{ card: string; canvas: string; title: string; data: string }>(sql`
    SELECT card,canvas,title,data FROM summit.lab_canvases WHERE owner=${owner}
  `);
  return rows;
}

export async function listCanvasKeys(db: Session, owner: string) {
  const { rows } = await db.execute<{ card: string; canvas: string }>(sql`
    SELECT card,canvas FROM summit.lab_canvases WHERE owner=${owner}
  `);
  return rows;
}

export async function hasCanvases(db: Session, owner: string, card?: string) {
  const scope = card === undefined ? sql.empty() : sql`AND card=${card}`;
  const { rows } = await db.execute(sql`SELECT 1 FROM summit.lab_canvases WHERE owner=${owner} ${scope} LIMIT 1`);
  return rows.length > 0;
}

/** Condition: the canvas is still at this revision. */
export const canvasUnchanged = (key: CanvasKey, revision: number) =>
  sql`EXISTS (SELECT 1 FROM summit.lab_canvases WHERE ${at(key)} AND revision=${revision})`;

/** Returns false when the canvas exists or the activity already has as many as allowed. */
export async function createCanvas(tx: Session, key: CanvasKey, title: string, history: History, now: number) {
  const { rowCount } = await tx.execute(sql`
    INSERT INTO summit.lab_canvases (owner,card,canvas,title,revision,data,updated)
    SELECT ${key.owner},${key.card},${key.canvas},${title},1,${JSON.stringify(history)},${now}
    WHERE (SELECT COUNT(*) FROM summit.lab_canvases WHERE owner=${key.owner} AND card=${key.card}) < ${canvasLimit}
    ON CONFLICT (owner,card,canvas) DO NOTHING
  `);
  return !!rowCount;
}

type Update = { title: string; history: History; whenIdle: boolean };

/** Returns false when the revision is stale or, with `whenIdle`, an AI request is running. */
export async function updateCanvas(tx: Session, key: CanvasKey, revision: number, update: Update) {
  const now = Date.now();
  const { rowCount } = await tx.execute(sql`
    UPDATE summit.lab_canvases SET data=${JSON.stringify(update.history)},title=${update.title},
      revision=revision+1,updated=${now}
    WHERE ${at(key)} AND revision=${revision} ${update.whenIdle ? sql`AND ${idle(key.owner, now)}` : sql.empty()}
  `);
  return !!rowCount;
}

/** Store history that is not part of the visualization, such as its picture. The revision stays the same. */
export async function updateHistory(tx: Session, key: CanvasKey, history: History) {
  await tx.execute(sql`UPDATE summit.lab_canvases SET data=${JSON.stringify(history)} WHERE ${at(key)}`);
}

export async function deleteCanvas(tx: Session, key: CanvasKey, revision: number, now: number) {
  const { rowCount } = await tx.execute(sql`
    DELETE FROM summit.lab_canvases WHERE ${at(key)} AND revision=${revision} AND ${idle(key.owner, now)}
  `);
  return !!rowCount;
}

type Imported = { card: string; canvas: string; title: string; history: unknown };

/** Add canvases from the tutorial or an archive. An existing canvas gets a newer revision. */
export async function replaceCanvases(tx: Session, owner: string, now: number, canvases: Imported[]) {
  if (!canvases.length) return;
  const rows = canvases.map(
    ({ card, canvas, title, history }) =>
      sql`(${owner},${card},${canvas},${title},${JSON.stringify(history)},1,${now})`,
  );
  await tx.execute(sql`
    INSERT INTO summit.lab_canvases AS current (owner,card,canvas,title,data,revision,updated) VALUES ${sql.join(rows, sql`, `)}
    ON CONFLICT (owner,card,canvas) DO UPDATE
    SET revision=current.revision+1,title=excluded.title,data=excluded.data,updated=excluded.updated
  `);
}
