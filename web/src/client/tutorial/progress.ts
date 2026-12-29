import type { Journey, Place, Progress, Run, Step } from "./types";

/** The step after the last one. */
export const finale = "finale";

export const available = (step: Step, run: Run) => step.needs?.(run) ?? true;

/** The next step, forwards or backwards, whose records exist. */
export function neighbor(journey: Journey, id: string, offset: 1 | -1, run: Run) {
  const { steps } = journey;
  for (let i = steps.findIndex((s) => s.id === id) + offset; i >= 0 && i < steps.length; i += offset)
    if (available(steps[i], run)) return steps[i];
}

/** Whether the open page belongs to the place, or is a tab or an entry inside it. */
export function isAt({ page, detail }: Run, place: Place) {
  const ids = [place.detail, place.also].filter((id) => !!id);
  return page === place.page && (!ids.length || ids.some((id) => detail === id || detail.startsWith(id + "~")));
}

/** The step that adds what the given step is missing: the closest one before it, or what that one needs. */
export function sourceStep(journey: Journey, id: string, run: Run): Step | undefined {
  const index = journey.steps.findIndex((s) => s.id === id);
  const found = journey.steps.slice(0, index).findLast((s) => s.creates && !s.done?.(run));
  return !found || available(found, run) ? found : sourceStep(journey, found.id, run);
}

export const starting = (journey: Journey): Progress => ({
  id: journey.id,
  version: journey.version,
  status: "active",
  step: journey.steps[0].id,
  session: crypto.randomUUID(),
});
