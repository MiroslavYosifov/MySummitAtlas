import { bigint, integer, pgSchema, primaryKey, text, uuid } from "drizzle-orm/pg-core";

const summit = pgSchema("summit");
export const plans = summit.table("plans", {
  owner: text("owner").primaryKey(),
  revision: integer("revision").notNull(),
  data: text("data").notNull(),
  updated: bigint("updated", { mode: "number" }).notNull(),
});

export const workspaceEntries = summit.table(
  "workspace_entries",
  {
    owner: text("owner").notNull(),
    key: text("entry_key").notNull(),
    version: integer("version").notNull(),
    data: text("data"),
    updated: bigint("updated", { mode: "number" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.owner, table.key] })],
);

export const publicShares = summit.table(
  "public_shares",
  {
    owner: text("owner").notNull(),
    target: text("target").notNull(),
    token: uuid("token").notNull().unique(),
    snapshot: text("snapshot").notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.target] })],
);

// Studio history is loaded only for the open canvas, never with the dashboard.
export const labCanvases = summit.table(
  "lab_canvases",
  {
    owner: text("owner").notNull(),
    card: text("card").notNull(),
    canvas: text("canvas").notNull(),
    title: text("title").notNull(),
    revision: integer("revision").notNull(),
    data: text("data").notNull(),
    updated: bigint("updated", { mode: "number" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.card, t.canvas] })],
);

// Integer microdollars. This ledger never stores a credential, prompt or model output.
export const labUsage = summit.table(
  "lab_usage",
  {
    owner: text("owner").notNull(),
    month: text("month").notNull(),
    request: text("request").notNull(),
    started: bigint("started", { mode: "number" }).notNull(),
    state: text("state").notNull(),
    cost: integer("cost").notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.month, t.request] })],
);

export const workspaceRecovery = summit.table(
  "workspace_recovery",
  {
    owner: text("owner").notNull(),
    id: text("id").notNull(),
    ref: text("ref").notNull(),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    created: bigint("created", { mode: "number" }).notNull(),
    data: text("data").notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.id] })],
);
