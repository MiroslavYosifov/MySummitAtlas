type Tagged = { tags?: string[] };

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

export function availableTags(items: Tagged[]) {
  return uniqueTags(items.flatMap((item) => item.tags ?? [])).sort((a, b) => a.localeCompare(b));
}

export function withTags(tags: string[], input: string) {
  return uniqueTags([...tags, ...input.split(/[,\n]/)]);
}

export function hasTags(item: Tagged, selected: string[]) {
  return selected.every((name) => item.tags?.some((tag) => tagKey(tag) === tagKey(name)));
}
