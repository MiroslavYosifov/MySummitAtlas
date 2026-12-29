import { z } from "zod";
import { linkedPlanning, plan } from "../records/plan";

/** PUT /api/plan */
export const planSchema = z.object({ revision: z.number().int().nonnegative(), plan });
export type PlanRequest = z.input<typeof planSchema>;
export type PlanResponse = { revision: number; createdAt?: number; updatedAt?: number };
export { linkedPlanning };
