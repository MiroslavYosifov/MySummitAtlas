import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

let db: NodePgDatabase<typeof schema> | undefined;

export function getDb() {
  if (!db) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is required for Summit storage.");
    const ca = process.env.DATABASE_SSL_CA;
    const url = ca ? new URL(connectionString) : undefined;
    // pg lets SSL parameters in a connection string override the SSL object.
    for (const key of ["ssl", "sslmode", "sslcert", "sslkey", "sslrootcert"]) url?.searchParams.delete(key);
    const pool = new Pool({
      connectionString: url?.toString() ?? connectionString,
      ...(ca ? { ssl: { ca, rejectUnauthorized: true } } : {}),
      max: 1,
      connectionTimeoutMillis: 10_000,
    });
    db = drizzle(pool, { schema });
  }
  return db;
}
