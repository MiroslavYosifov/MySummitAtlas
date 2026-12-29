import type { PlanResponse } from "@/shared/contracts/plan";
import type { SaveResponse, SyncResponse } from "@/shared/contracts/workspace";
import type { Plan } from "@/shared/plan/model";
import { canonicalEntry, type Workspace } from "@/shared/workspace/model";

/** Changes from the server, applied to what the browser already has. These functions change nothing in place. */
export function applySync(state: Workspace, sync: SyncResponse): Workspace {
  if (sync.full) return sync.full;
  const items = new Map(state.library.items.map((entry) => [entry.id, entry]));
  const versions = { ...state.library.versions };
  for (const { key, version, data } of sync.rows ?? []) {
    versions[key] = version;
    if (data) items.set(key, canonicalEntry(data));
    else items.delete(key);
  }
  return {
    ...state,
    snapshot: sync.snapshot || state.snapshot,
    library: { items: Array.from(items.values()), versions },
  };
}

export function applyEntry(state: Workspace, key: string, { entry, version }: SaveResponse): Workspace {
  const items = state.library.items.slice();
  const index = items.findIndex((item) => item.id === key);
  if (entry) {
    if (index < 0) items.push(entry);
    else items[index] = entry;
  } else if (index >= 0) items.splice(index, 1);
  return { ...state, library: { items, versions: { ...state.library.versions, [key]: version } } };
}

export function applyPlan(state: Workspace, plan: Plan, { revision, createdAt, updatedAt }: PlanResponse): Workspace {
  return { ...state, snapshot: { revision, plan: { ...plan, createdAt, updatedAt } } };
}

/** Remove a lab with its contents. Exercises stay in the library without a lab. */
export function applyRemoval(state: Workspace, versions: Record<string, number>): Workspace {
  const removed = (id: string) => Object.hasOwn(versions, id);
  return {
    ...state,
    library: {
      items: state.library.items
        .filter((entry) => !removed(entry.id))
        .map((entry) =>
          entry.kind === "card" && entry.type === "exercise" && entry.topicId && removed(entry.topicId)
            ? { ...entry, topicId: undefined }
            : entry,
        ),
      versions: { ...state.library.versions, ...versions },
    },
  };
}
