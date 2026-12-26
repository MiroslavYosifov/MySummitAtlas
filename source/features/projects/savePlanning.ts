"use client";

import type { Context } from "../workspace/context";
import { type Project, type Planning, simID } from "@/domain/workspace/model";
import { withSimulationPlanning, withPlanning } from "@/domain/workspace/planning";

export function commit(ctx: Context, p: Project, plan: Planning) {
  return p.id === simID
    ? ctx.api.savePlan(withSimulationPlanning(ctx.api.data.snapshot.plan, plan))
    : ctx.api.store(withPlanning(p, plan));
}
