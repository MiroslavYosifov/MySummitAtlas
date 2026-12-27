import type { Card } from "@/shared/workspace/catalog";

export function tagName(name: string) {
  return name.trim().replace(/^#+/, "").trim();
}

export const tagKey = (name: string) => tagName(name).toLowerCase();

function uniqueTags(names: string[]) {
  const values = new Map<string, string>();
  for (const name of names) {
    const key = tagKey(name);
    if (key && !values.has(key)) values.set(key, tagName(name));
  }
  return [...values.values()];
}

export function availableTags(cards: Card[]) {
  return uniqueTags(cards.flatMap((card) => card.tags ?? [])).sort((a, b) => a.localeCompare(b));
}

export function withTags(tags: string[], input: string) {
  return uniqueTags([...tags, ...input.split(/[,\n]/)]);
}

export function hasTags(card: Card, selected: string[]) {
  return selected.every((name) => card.tags?.some((tag) => tagKey(tag) === tagKey(name)));
}
