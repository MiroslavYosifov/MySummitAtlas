import type { RefObject } from "react";
import { t as uiText } from "../i18n";
import {
  Bold,
  Braces,
  CodeXml,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  NotebookPen,
  Table2,
  Workflow,
  type LucideIcon,
} from "lucide-react";

export function MarkdownTools({
  field,
  value,
  change,
  maxLength = 32000,
  disabled = false,
  group = "all",
}: {
  field: RefObject<HTMLTextAreaElement | null>;
  value: string;
  change: (s: string) => void;
  maxLength?: number;
  disabled?: boolean;
  group?: "all" | "main" | "extra";
}) {
  type Tool = [LucideIcon, string, string, string, string];
  const tools: Tool[] = [
    [Bold, "Удебелен текст", "**", "**", uiText("Удебелен текст")],
    [Italic, "Курсив", "*", "*", uiText("Курсив")],
    [Heading2, "Заглавие", "\n## ", "\n", uiText("Заглавие")],
    [List, "Списък", "\n- ", "\n", uiText("Елемент")],
    [CodeXml, "Код", "`", "`", uiText("Код")],
    [Braces, "Блок с код", "\n```js\n", "\n```\n", ""],
    [Table2, "Таблица", "\n| A | B |\n| --- | --- |\n| ", " |  |\n", uiText("Ред")],
    [Link2, "Външна връзка", "[", "](https://)", uiText("Текст")],
    [NotebookPen, "Връзка към бележка", "[[", "]]", uiText("Име на бележка")],
    [ImagePlus, "Снимка", "![" + uiText("Описание") + "](", ")", "https://"],
    [Workflow, "Схема", "\n```flow\n", "\n```\n", "Client → API → Database"],
  ];
  const primary = [Bold, Italic, Heading2, List, Link2, CodeXml];
  const visible =
    group === "all" ? tools : tools.filter(([icon]) => primary.includes(icon) === (group === "main"));
  return (
    <>
      {" "}
      {visible.map(([Icon, name, a, b, s]) => (
        <button
          type="button"
          key={name}
          title={uiText(name)}
          aria-label={uiText(name)}
          className="s-ib"
          disabled={disabled}
          onClick={() => {
            const el = field.current!;
            const from = el.selectionStart,
              to = el.selectionEnd;
            const selection = value.slice(from, to) || s;
            const next = value.slice(0, from) + a + selection + b + value.slice(to);
            if (next.length > maxLength) return;
            change(next);
            requestAnimationFrame(() => {
              el.focus();
              el.setSelectionRange(from + a.length, from + a.length + selection.length);
            });
          }}
        >
          <Icon size={16} aria-hidden="true" />
        </button>
      ))}
    </>
  );
}
