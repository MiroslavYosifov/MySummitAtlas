// Retain the original Markdown as the source of truth, including blank lines inside fences.
export function blocks(text: string) {
  const result: string[] = [];
  let part = "",
    fence = "";
  for (const line of text.match(/[^\n]*\n|[^\n]+$/g) || []) {
    const mark = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1];
    if (
      !fence &&
      part.trim() &&
      (mark || /^#{1,6}\s/.test(line) || (/\n[ \t\r]*\n$/.test(part) && line.trim()))
    ) {
      result.push(part);
      part = "";
    }
    part += line;
    if (mark && !fence) fence = mark;
    else if (fence && mark?.startsWith(fence) && line.trim() === mark) fence = "";
  }
  if (part || !result.length) result.push(part);
  return result;
}
export function joinBlocks(items: string[]) {
  return items
    .map((v, i) =>
      i === items.length - 1 ? v : v.endsWith("\n\n") ? v : v.endsWith("\n") ? v + "\n" : v + "\n\n",
    )
    .join("");
}
export const heading = (block: string) => block.trim().match(/^#{1,3}\s+([^\n]+)/)?.[1];
export function quickCheck(block: string) {
  const match = block.trim().match(/^\?\? (.+)\r?\n([\s\S]+)$/);
  return match ? { question: match[1], answer: match[2] } : null;
}
