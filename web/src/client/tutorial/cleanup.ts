import type { Context } from "../core/context";
import { parent } from "@/shared/workspace/catalog";
import { labRemoval } from "@/shared/labs/labTree";

/**
 * Deletes the chosen records of a tutorial session. Everything goes to the trash.
 * Records that the person linked to them or put next to them stay.
 */
export async function removeRecords(ctx: Context, ids: string[]) {
  const { api, labs } = ctx;
  const { items } = api.data.library;
  const gone = new Set(ids);
  for (const id of ids) {
    if (!items.some((entry) => entry.id === id)) continue;
    const topic = labs.byTopic.get(id);
    if (!topic) {
      if (!(await api.remove(id))) return false;
      continue;
    }
    // The first activity holds the visualization. Others were added by the person.
    const [first, ...own] = [...labs.items(id)].sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
    for (const card of own) if (!(await api.store({ ...card, topicId: undefined }, ""))) return false;
    const targets = labRemoval(labs, id, items).filter((entry) => entry.id === id || entry.id === first?.id);
    if (!(await api.removeLab(id, targets))) return false;
  }
  // The folders were made for the path. Keep them if anything else is inside.
  const folders = [
    ...ctx.folders.filter((folder) => !ctx.cards.some((c) => c.folder === folder.id && !gone.has(c.id) && parent(c.type) === "knowledge")),
    ...labs.labs.filter((lab) => lab.created && !labs.children(lab.id).some((topic) => !gone.has(topic.id))),
  ];
  for (const folder of folders)
    if (folder.ref && gone.has(folder.ref.split(":")[0]) && !(await api.remove(folder.id))) return false;
  return true;
}
