import { sql, type SQL } from "drizzle-orm";
import type { Session } from "../db/transaction";

// A request older than this can no longer be running.
const recent = 180_000;

/** Condition: this account has no AI request in progress. */
export const idle = (owner: string, now: number) =>
  sql`NOT EXISTS (SELECT 1 FROM summit.lab_usage WHERE owner=${owner} AND state='pending' AND started>${now - recent})`;

export async function hasPendingRequest(db: Session, owner: string, now: number) {
  const { rows } = await db.execute<{ idle: boolean }>(sql`SELECT ${idle(owner, now)} AS idle`);
  return !rows[0].idle;
}

export async function monthTotals(db: Session, owner: string, month: string) {
  const { rows: [totals] } = await db.execute<{ spent: string; held: string }>(sql`
    SELECT COALESCE(SUM(cost) FILTER (WHERE state='done'),0)::text AS spent,
      COALESCE(SUM(cost) FILTER (WHERE state<>'done'),0)::text AS held
    FROM summit.lab_usage WHERE owner=${owner} AND month=${month}
  `);
  return { spent: Number(totals.spent), held: Number(totals.held) };
}

type Hold = { owner: string; month: string; request: string };

/**
 * Reserve the highest possible cost in one statement. It fails when the limit is too low, another
 * request is running, this request was already sent, or the `eligible` condition no longer holds.
 */
export async function reserveCost(
  tx: Session,
  { owner, month, request }: Hold,
  { cost, limit, now, eligible }: { cost: number; limit: number; now: number; eligible?: SQL },
) {
  const { rowCount } = await tx.execute(sql`
    INSERT INTO summit.lab_usage (owner,month,request,started,state,cost)
    SELECT ${owner},${month},${request},${now},'pending',${cost}
    WHERE (SELECT COALESCE(SUM(cost),0) FROM summit.lab_usage WHERE owner=${owner} AND month=${month}) + ${cost}::integer <= ${limit}
      AND ${idle(owner, now)} AND ${eligible ?? sql`TRUE`}
    ON CONFLICT (owner,month,request) DO NOTHING
  `);
  return !!rowCount;
}

/** Record the final cost. With an unknown cost, the reserved amount keeps counting towards the limit. */
export async function settleCost(tx: Session, { owner, month, request }: Hold, cost: number | null) {
  await tx.execute(
    cost === null
      ? sql`UPDATE summit.lab_usage SET state='unknown' WHERE owner=${owner} AND month=${month} AND request=${request}`
      : sql`UPDATE summit.lab_usage SET state='done',cost=${cost} WHERE owner=${owner} AND month=${month} AND request=${request}`,
  );
}
