import { z } from "zod";

const target = z
  .string()
  .regex(/^(project|topic)-[a-z0-9-]+$/)
  .max(81);
/** POST /api/share. Anyone may view. The rest needs a session. */
export const shareSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("view"), token: z.string().uuid() }).strict(),
  z.object({ op: z.literal("status"), target }).strict(),
  z.object({ op: z.literal("publish"), target, previous: z.string().uuid().nullable() }).strict(),
  z.object({ op: z.literal("revoke"), target, token: z.string().uuid() }).strict(),
]);
export type ShareRequest = z.input<typeof shareSchema>;
/** The answer to every action except `view`, which returns a SharedItem. */
export type ShareResponse = { token: string | null };
