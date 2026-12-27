import { markdownPreview } from "../ui/markdownPreview";

// Only promote a plain line when it fits the title without losing content.
export function noteText(title: string, text: string) {
  const name = title.trim();
  if (name) return { name, details: text };
  const [first, ...rest] = text.trimStart().split(/\r?\n/);
  const line = first.trim();
  const derived = markdownPreview(line, 120) || line.slice(0, 120);
  return {
    name: derived.replace(/[\uD800-\uDBFF]…?$/, "…"),
    details: derived === line && rest.some((row) => row.trim()) ? rest.join("\n") : text,
  };
}
