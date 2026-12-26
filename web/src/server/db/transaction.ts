import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "./schema";

export type Session = Pick<NodePgDatabase<typeof schema>, "execute">;
export type Database = Pick<NodePgDatabase<typeof schema>, "execute" | "transaction">;

// Every multi-record write and Labs reservation takes the same owner lock.
// This also protects freshly seeded owners who have no rows to lock yet.
export function writeWorkspace<T>(db: Database, owner: string, work: (tx: Session) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${owner}, 0))`);
    return work(tx);
  });
}
