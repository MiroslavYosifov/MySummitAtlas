import { PGlite } from "@electric-sql/pglite";
import { PgDialect } from "drizzle-orm/pg-core";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../../supabase/migrations/20261225000100_summit_schema.sql", import.meta.url), "utf8");
const sharing = await readFile(new URL("../../supabase/migrations/20261227000100_public_shares.sql", import.meta.url), "utf8");
const dialect = new PgDialect();

export async function testDatabase(t) {
  const conn = await PGlite.create();
  t.after(() => conn.close());
  await conn.exec(migration);
  await conn.exec(sharing);
  await conn.exec("SET search_path TO summit, public");

  function session(client) {
    return {
      async execute(statement) {
        const { sql, params } = dialect.sqlToQuery(statement);
        const result = await client.query(sql, params);
        return { rows: result.rows, rowCount: result.rows.length || result.affectedRows || 0 };
      },
    };
  }
  return {
    conn,
    ...session(conn),
    transaction: (work) => conn.transaction((tx) => work(session(tx))),
  };
}
