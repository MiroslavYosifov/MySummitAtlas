import type { PlanRequest, PlanResponse } from "@/shared/contracts/plan";
import type {
  RemoveLabRequest, RemoveLabResponse, SaveRequest, SaveResponse, SyncRequest, SyncResponse,
} from "@/shared/contracts/workspace";
import type { Entry, Workspace } from "@/shared/workspace/model";
import type { Plan } from "@/shared/plan/model";
import { call, send } from "./http";

const path = "/api/workspace";

export const loadWorkspace = () => call<Workspace>(path);

/** What changed since the known versions, or null when nothing did. */
export async function syncWorkspace(known: Omit<SyncRequest, "account"> & { account?: string }) {
  const response = await send(path, { body: known });
  return response.status === 204 ? null : ((await response.json()) as SyncResponse);
}

export const saveEntry = (key: string, version: number, entry: Entry | null) =>
  call<SaveResponse>(path, { method: "PUT", body: { key, version, entry } satisfies SaveRequest });

export const removeLab = (key: string, expected: Record<string, number>) =>
  call<RemoveLabResponse>(path, {
    method: "PUT",
    body: { op: "removeLab", key, expected } satisfies RemoveLabRequest,
  });

export const savePlan = (plan: Plan, revision: number) =>
  call<PlanResponse>("/api/plan", { method: "PUT", body: { plan, revision } satisfies PlanRequest });
