// Only summaries use this projection. Editors keep the full original Markdown.
export function markdownPreview(text = "", limit = 160) {
  const clean = text
    .slice(0, Math.max(2048, limit * 8))
    .split(/\r?\n/)
    .map((raw) => {
      const row = raw.trim();
      if (/^(?:\x60{3}|~{3})/.test(row) || /^[-|: ]+$/.test(row)) return "";
      if (row.startsWith("|") && row.endsWith("|")) return row.slice(1, -1).split("|").join(" · ");
      return row.replace(/^(?:#{1,6}|>|\?\?|[-+*]|\d+\.)\s+/, "");
    })
    .join(" ")
    .replace(/!?\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\[\[|\]\]|\*\*|__|~~|\x60/g, "")
    .replace(/(^|\s)[*_]([^*_\n]+)[*_](?=\s|[.,!?]|$)/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length <= limit ? clean : clean.slice(0, limit - 1).trimEnd() + "…";
}
