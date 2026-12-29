import { z } from "zod";
import type { Entry, Todo } from "../workspace/model";
import type { Plan } from "../plan/model";

const upload = z.string().regex(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
const memory = z.string().max(200).refine((id) => !id.includes("\0"));
const restoring = {
  /** The state the archive was compared with. A newer one is a conflict. */
  stamp: z.string(),
  /** Replace existing records with the ones in the archive. */
  replace: z.boolean().optional(),
};

/** POST /api/recovery */
export const recoverySchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("restore"), archive: z.unknown(), ...restoring }),
  /** Large archives are uploaded to a signed address first. */
  z.object({ op: z.literal("stageArchive") }),
  z.object({ op: z.literal("restoreArchive"), id: upload, ...restoring }),
  z.object({ op: z.literal("discardArchive"), id: upload }),
  z.object({ op: z.literal("forget"), id: memory }),
  z.object({
    op: z.literal("draft"),
    id: memory.refine((id) => /^draft-[a-z0-9:-]+$/.test(id)),
    data: z.unknown().refine((data) => data != null),
  }),
]);
export type RecoveryRequest = z.input<typeof recoverySchema>;
export type StageResponse = { id: string; url: string };
export type RestoreResponse = { count: number };

/** GET /api/recovery lists the trash, or the earlier versions of one record. */
export type MemoryRow = { id: string; ref: string; kind: string; title: string; created: number };
/** GET /api/recovery?id= returns the saved content, or null when it is gone. */
export type MemoryContent = Entry | Todo[] | Plan["tasks"] | null;
