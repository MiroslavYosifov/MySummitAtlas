import { linkedPlanning, planSchema, type PlanResponse } from "@/shared/contracts/plan";
import { bodyLimits, parseJson, readBody, trustedJson } from "../http/guard";
import { failure, json } from "../http/respond";
import { requestOwner } from "../auth/session";
import { readPlan, savePlan } from "./service";
import { getDb } from "../db";

export async function GET(req: Request) {
  const owner = await requestOwner(req);
  if (!owner) return failure("sign_in_required", "Please sign in again.");
  return json(await readPlan(getDb(), owner));
}
export async function PUT(req: Request) {
  if (!trustedJson(req)) return failure("request_refused", "Invalid request.");
  const owner = await requestOwner(req);
  if (!owner) return failure("sign_in_required", "Please sign in again.");
  const payload = await readBody(req, bodyLimits.record);
  if (payload === null)
    return failure("too_large", "Plan size limit reached. Export a copy and shorten long notes.");
  const result = planSchema.safeParse(parseJson(payload));
  if (!result.success)
    return failure("invalid_request", "Review the most recent changes. An entry exceeds its allowed range.");
  const { revision, plan } = result.data;
  if (!linkedPlanning(plan.tasks, plan)) return failure("invalid_request", "A linked record is missing.");
  const saved = await savePlan(getDb(), owner, revision, plan);
  if (saved === "invalid") return failure("invalid_reference", "invalid_reference");
  return saved
    ? json(saved satisfies PlanResponse)
    : failure(
        "conflict",
        "This plan changed in another tab. Export your copy before loading the latest version.",
      );
}
