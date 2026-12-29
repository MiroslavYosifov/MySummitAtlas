import type { SQL } from "drizzle-orm";
import { LIMIT, MEMBER_LIMIT, type Access, type Usage } from "@/shared/labs/types";
import { writeWorkspace, type Database, type Session } from "../db/transaction";
import { Refusal } from "../refusal";
import { monthTotals, reserveCost, settleCost } from "./usage-repository";

const same = (a?: string, b?: string) => !!a?.trim() && a.trim().toLowerCase() === b?.trim().toLowerCase();

export function accessFor(email?: string, allowed?: string, configured = false): Access {
  if (!allowed?.trim() || !email?.trim()) return "unconfigured";
  return configured ? "ready" : "no-key";
}

/** Record the final cost, optionally in the transaction that saves the result. */
export type Settle = (cost: number | null, tx?: Session) => Promise<void>;

/** The monthly AI allowance of one account. All AI features share it. */
export function budgetFor(db: Database, { userId, email }: { userId: string; email: string }, ownerEmail?: string) {
  const limit = same(email, ownerEmail) ? LIMIT : MEMBER_LIMIT;
  const month = new Date().toISOString().slice(0, 7);
  const usage = async (): Promise<Usage> => ({ month, limit, ...(await monthTotals(db, userId, month)) });
  return {
    usage,
    /** Hold the highest possible cost before the model is called. */
    async reserve(request: string, cost: number, eligible?: SQL): Promise<Settle> {
      const hold = { owner: userId, month, request };
      const held = await writeWorkspace(db, userId, (tx) =>
        reserveCost(tx, hold, { cost, limit, now: Date.now(), eligible }),
      );
      if (!held) {
        const u = await usage();
        if (u.held + u.spent + cost > limit)
          throw new Refusal("ai_budget", "Оставащият лимит за Labs е недостатъчен за тази заявка. Опитай по-кратък въпрос.");
        throw new Refusal(
          "ai_busy",
          "Има активна заявка, повторно изпращане или по-нова версия. Изчакай и обнови платното.",
        );
      }
      return (final, tx = db) => settleCost(tx, hold, final);
    },
  };
}
export type Budget = ReturnType<typeof budgetFor>;
