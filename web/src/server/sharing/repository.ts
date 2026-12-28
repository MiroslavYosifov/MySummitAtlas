import { sql } from "drizzle-orm";
import type { SharedItem } from "@/shared/sharing";
import type { Session } from "../db/transaction";

export async function findShareToken(db: Session, owner: string, target: string) {
  const { rows } = await db.execute<{ token: string }>(sql`
    SELECT token FROM summit.public_shares WHERE owner=${owner} AND target=${target}
  `);
  return rows[0]?.token ?? null;
}

/** The published snapshot. Anyone who has the token may read it. */
export async function findSharedItem(db: Session, token: string): Promise<SharedItem | null> {
  const { rows } = await db.execute<{ snapshot: string }>(sql`
    SELECT snapshot FROM summit.public_shares WHERE token=${token}::uuid
  `);
  return rows[0] ? JSON.parse(rows[0].snapshot) : null;
}

/** Condition: the link is still published. */
export const shareExists = (token: string) =>
  sql`EXISTS (SELECT 1 FROM summit.public_shares WHERE token=${token}::uuid)`;

export async function putShare(tx: Session, owner: string, target: string, token: string, snapshot: string) {
  await tx.execute(sql`
    INSERT INTO summit.public_shares (owner,target,token,snapshot) VALUES (${owner},${target},${token},${snapshot})
    ON CONFLICT (owner,target) DO UPDATE SET snapshot=excluded.snapshot
  `);
}

export async function deleteShare(tx: Session, owner: string, target: string) {
  await tx.execute(sql`DELETE FROM summit.public_shares WHERE owner=${owner} AND target=${target}`);
}
