import { z } from "zod";
import { plannerPath } from "../routes";
import { badges, normalizeLink, simAppID } from "../workspace/model";
import { key, name, tone } from "./fields";

export const app = z.object({
  kind: z.literal("app"),
  glyph: z.string().trim().max(8).optional(),
  id: key,
  name,
  url: z.string().max(2500),
  icon: z.enum(badges),
  star: z.boolean(),
  tone,
  group: z.string().trim().min(1).max(48),
});

export type AppLink = z.infer<typeof app>;

export function validApp(e: AppLink) {
  return e.id === simAppID
    ? e.url === plannerPath && e.icon === "sim"
    : !!e.url && normalizeLink(e.url) === e.url && e.icon !== "sim";
}
