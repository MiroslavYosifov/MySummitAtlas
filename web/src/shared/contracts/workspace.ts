import { z } from "zod";
import { entry, validEntry, type Entry } from "../records/entry";
import { key } from "../records/fields";
import { canonicalEntry, simAppID, simID, type Workspace } from "../workspace/model";

/** PUT /api/workspace: save one record, or delete it with a null entry. */
export const requestSchema = z
  .object({
    version: z.number().int().nonnegative(),
    key,
    entry: entry.transform(canonicalEntry).nullable(),
  })
  .refine(({ key: k, entry: e }) => {
    if (k === simID) return false;
    if (!e) return k !== simAppID && /^(app|course|project|category|folder|card|board|lab|topic)-/.test(k);
    return validEntry(k, e);
  });
export type SaveRequest = z.input<typeof requestSchema>;
export type SaveResponse = { version: number; entry: Entry | null };

/** PUT /api/workspace: delete a lab or a topic with everything in it. */
export const removeLabSchema = z.object({
  op: z.literal("removeLab"),
  key: key.refine((k) => /^(lab|topic)-/.test(k)),
  expected: z.record(key, z.number().int().nonnegative().safe()),
});
export type RemoveLabRequest = z.input<typeof removeLabSchema>;
export type RemoveLabResponse = { versions: Record<string, number> };

/** POST /api/workspace: ask for the changes since the known versions. */
export const syncSchema = z.object({
  account: z.string(),
  versions: z.record(z.string().refine((k) => !k.includes("\0")), z.number().int().safe()),
  revision: z.number().int().safe(),
});
export type SyncRequest = z.input<typeof syncSchema>;
/** Everything, or only what changed. The answer is 204 when nothing did. */
export type SyncResponse =
  | { full: Workspace }
  | {
      full?: undefined;
      rows: { key: string; version: number; data: Entry | null }[];
      snapshot?: Workspace["snapshot"];
    };
