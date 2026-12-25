import { sqliteTable, text, integer, primaryKey } from "drizzle-orm/sqlite-core";
export const plans = sqliteTable("plans", {
  owner: text("owner").primaryKey(),
  revision: integer("revision").notNull(),
  data: text("data").notNull(),
  updated: integer("updated").notNull(),
});

export const workspaceEntries = sqliteTable(
  "workspace_entries",
  {
    owner: text("owner").notNull(),
    key: text("entry_key").notNull(),
    version: integer("version").notNull(),
    data: text("data"),
    updated: integer("updated").notNull(),
  },
  (table) => [primaryKey({ columns: [table.owner, table.key] })],
);

// Studio history is loaded only for the open canvas, never with the dashboard.
export const labCanvases = sqliteTable(
  "lab_canvases",
  {
    owner: text("owner").notNull(),
    card: text("card").notNull(),
    canvas: text("canvas").notNull(),
    title: text("title").notNull(),
    revision: integer("revision").notNull(),
    data: text("data").notNull(),
    updated: integer("updated").notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.card, t.canvas] })],
);

// Integer microdollars. This ledger never stores a credential, prompt or model output.
export const labUsage = sqliteTable(
  "lab_usage",
  {
    owner: text("owner").notNull(),
    month: text("month").notNull(),
    request: text("request").notNull(),
    started: integer("started").notNull(),
    state: text("state").notNull(),
    cost: integer("cost").notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.month, t.request] })],
);

export const workspaceRecovery = sqliteTable(
  "workspace_recovery",
  {
    owner: text("owner").notNull(),
    id: text("id").notNull(),
    ref: text("ref").notNull(),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    created: integer("created").notNull(),
    data: text("data").notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.id] })],
);
