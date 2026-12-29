"use client";

import type { Context } from "../core/context";
import { type Project, type Planning, simID } from "@/shared/workspace/model";
import { withSimulationPlanning, withPlanning } from "@/shared/domain/planning";

export function commit(ctx: Context, p: Project, plan: Planning) {
  return p.id === simID
    ? ctx.api.savePlan(withSimulationPlanning(ctx.api.data.snapshot.plan, plan))
    : ctx.api.store(withPlanning(p, plan));
}
