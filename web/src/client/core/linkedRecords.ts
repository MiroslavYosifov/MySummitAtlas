import { targets } from "./navigation";
import { effectiveGraph } from "./relations";
import type { Context } from "./context";

/** Tells which records are linked to another one. */
export function linkedRecords(ctx: Context) {
  const valid = new Set(targets(ctx).map((x) => x.id));
  return new Set(
    effectiveGraph(ctx)
      .pairs.filter(([a, b]) => valid.has(a) && valid.has(b))
      .flat(),
  );
}
