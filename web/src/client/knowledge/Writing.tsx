"use client";
import { Sketch, sketch } from "../labs/Sketch";
import { t as uiText, uiLocale } from "../i18n";

import { useRef, useState, type ReactNode } from "react";
import {
  Bold,
  Braces,
  CodeXml,
  Eye,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  NotebookPen,
  Pencil,
  Sparkles,
  Table2,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import Markdown from "react-markdown";
import highlight from "rehype-highlight";
import gfm from "remark-gfm";
import type { Context } from "../workspace/context";
import { type Card, parent } from "@/shared/workspace/catalog";
import { visit, wikiLink } from "../workspace/navigation";
import { blocks, quickCheck } from "../labs/theoryBlocks";
import { Recovery } from "../recovery/Recovery";
import "highlight.js/styles/github-dark.css";
function Copy({ text }: { text: string }) {
  const [done, set] = useState(false);
  return (
    <button
      type="button"
      className="s-link"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set(true);
          setTimeout(() => set(false), 1700);
        } catch {
          window.prompt(uiText("Копирай с Ctrl+C"), text);
        }
      }}
    >
      {done ? uiText("Копирано") : uiText("Копирай")}
    </button>
  );
}
function Code({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLPreElement>(null);
  const [done, set] = useState(false);
  return (
    <div className="u-snippet">
      <button
        type="button"
        className="s-btn"
        onClick={async () => {
          const text = ref.current?.textContent || "";
          try {
            await navigator.clipboard.writeText(text);
            set(true);
            setTimeout(() => set(false), 1600);
          } catch {
            window.prompt(uiText("Копирай кода"), text);
          }
        }}
      >
        {done ? uiText("Копирано") : uiText("Копирай")}
      </button>
      <pre ref={ref}>{children}</pre>
    </div>
  );
}
function diagram(raw: string) {
  return (
    <div className="u-diagram">
      {raw
        .split("\n")
        .filter((l) => l.trim())
        .map((line, i) => (
          <div className="u-line" key={i}>
            {line.split(/\s*(?:--?>|→)\s*/g).map((part, k) => (
              <span key={k}>
                {k > 0 && <b>→</b>}
                <em>{part}</em>
              </span>
            ))}
          </div>
        ))}
    </div>
  );
}
export function Body({ text, ctx }: { text: string; ctx?: Context }) {
  const blocks = text.split(/(^```flow\s*\n[\s\S]*?^```[ \t]*$)/gm);
  return (
    <>
      {blocks.map((raw, i) =>
        i % 2 ? (
          <div key={i}>{diagram(raw.replace(/^```flow|```\s*$/g, ""))}</div>
        ) : (
          <Markdown
            key={i}
            skipHtml
            remarkPlugins={[gfm]}
            rehypePlugins={[highlight]}
            components={{
              pre: ({ children }) => <Code>{children}</Code>,
              img: ({ src, alt }) =>
                ctx && typeof src === "string" && src.startsWith("https://") ? (
                  <img loading="lazy" src={src} alt={alt || ""} referrerPolicy="no-referrer" />
                ) : null,
              a: ({ href, children }) => {
                if (href?.startsWith("#wiki-")) {
                  if (!ctx) return <span>{children}</span>;
                  const title = decodeURIComponent(href.slice(6));
                  const match = wikiLink(ctx, title);
                  return match ? (
                    <button className="s-link" type="button" onClick={match}>
                      {children}
                    </button>
                  ) : (
                    <span title={uiText("Няма запис с това име")}>[[{title}]]</span>
                  );
                }
                return href?.startsWith("https://") ? (
                  <a href={href} target="_blank" rel="noreferrer">
                    {children}
                  </a>
                ) : (
                  <span>{children}</span>
                );
              },
            }}
          >
            {raw
              .split(/(```[\s\S]*?```|`[^`\n]*`)/g)
              .map((part, k) =>
                k % 2
                  ? part
                  : part.replace(
                      /\[\[([^\]\n]{1,120})\]\]/g,
                      (_, s) =>
                        "[" +
                        s +
                        "](#wiki-" +
                        encodeURIComponent(s).replace(/\(/g, "%28").replace(/\)/g, "%29") +
                        ")",
                    ),
              )
              .join("")}
          </Markdown>
        ),
      )}
    </>
  );
}
export function Block({ value, ctx }: { value: string; ctx?: Context }) {
  const check = quickCheck(value);
  const [open, show] = useState(false);
  const drawing = sketch(value);
  if (drawing) return <Sketch items={drawing} />;
  if (check)
    return (
      <div className="th-quick ex-stack">
        <b>{check.question}</b>
        <div>
          <button type="button" className="s-btn ex-soft" aria-expanded={open} onClick={() => show(!open)}>
            {uiText(open ? "Скрий решението" : "Покажи отговора")}
          </button>
        </div>
        {open && <Body ctx={ctx} text={check.answer} />}
      </div>
    );
  return <Body ctx={ctx} text={value} />;
}

function SectionBody({ text, ctx }: { text: string; ctx?: Context }) {
  if (!/^(?:\?\? |```summit-sketch)/m.test(text)) return <Body text={text} ctx={ctx} />;
  return blocks(text).map((value, i) => <Block key={i} value={value} ctx={ctx} />);
}
export function Reader({ text, ctx }: { text: string; ctx?: Context }) {
  const sections: { title: string; body: string[] }[] = [{ title: "", body: [] }];
  let fence = false;
  for (const line of text.split("\n")) {
    if (line.startsWith("```")) fence = !fence;
    if (!fence && /^#{1,3}\s+/.test(line)) sections.push({ title: line.replace(/^#+\s+/, ""), body: [] });
    else sections.at(-1)!.body.push(line);
  }
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="u-md" ref={ref}>
      {sections.length > 2 && (
        <nav aria-label={uiText("Съдържание")} className="u-line">
          {sections.slice(1).map((s, i) => (
            <button
              type="button"
              className="s-link"
              key={i}
              onClick={() => {
                const el = ref.current?.querySelectorAll("details")[i];
                if (el) {
                  el.open = true;
                  el.scrollIntoView({ block: "start" });
                }
              }}
            >
              {s.title}
            </button>
          ))}
        </nav>
      )}
      {sections.map((s, i) =>
        i === 0 ? (
          <SectionBody key={i} ctx={ctx} text={s.body.join("\n")} />
        ) : (
          <details key={i} open>
            <summary>{s.title}</summary>
            <SectionBody ctx={ctx} text={s.body.join("\n")} />
          </details>
        ),
      )}
    </div>
  );
}
export function Writer({
  openBlocks,
  maxLength = 32000,
  autoFocus = false,
  value,
  change,
  ctx,
}: {
  openBlocks?: () => void;
  maxLength?: number;
  autoFocus?: boolean;
  value: string;
  change: (s: string) => void;
  ctx: Context;
}) {
  const ref = useRef<HTMLTextAreaElement>(null),
    [view, show] = useState(false);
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
  return (
    <div className="entry-writer">
      <div className="entry-toolbar" role="group" aria-label={uiText("Форматиране")}>
        {tools.map(([Icon, name, a, b, s]) => (
          <button
            type="button"
            key={name}
            title={uiText(name)}
            aria-label={uiText(name)}
            className="s-ib"
            disabled={view}
            onClick={() => {
              const el = ref.current!;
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
        <button className="entry-preview" type="button" onClick={() => show(!view)}>
          {view ? <Pencil size={15} /> : <Eye size={15} />}
          {view ? uiText("Редакция") : uiText("Преглед")}
        </button>
      </div>
      {view ? (
        <div className="entry-reading">
          {value.trim() ? (
            <Reader text={value} ctx={ctx} />
          ) : (
            <small>{uiText("Няма съдържание за преглед.")}</small>
          )}
        </div>
      ) : (
        <textarea
          ref={ref}
          rows={10}
          value={value}
          aria-label="Markdown"
          autoFocus={autoFocus}
          maxLength={maxLength}
          onChange={(e) => change(e.target.value)}
          placeholder={uiText("Започни да пишеш…")}
        />
      )}
      {openBlocks && (
        <div className="entry-writing-actions">
          <button type="button" className="s-link" onClick={openBlocks}>
            <Sparkles size={16} />
            {uiText("Блокове, шаблони и AI")}
          </button>
          <small>
            {value.length} / {maxLength.toLocaleString(uiLocale())}
          </small>
        </div>
      )}
    </div>
  );
}
function Sheet({ text, ctx }: { text: string; ctx: Context }) {
  const [q, set] = useState("");
  if (text.includes("```") || text.includes("| ---")) return <Reader text={text} ctx={ctx} />;
  return (
    <div className="u-stack">
      <div className="u-line">
        <input
          placeholder={uiText("Намери команда…")}
          aria-label={uiText("Търси команда")}
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        <Copy text={text} />
      </div>
      {text
        .split("\n")
        .filter((l) => l.trim() && l.toLowerCase().includes(q.toLowerCase()))
        .map((l, i) => (
          <div className="u-line u-row" key={i}>
            <code style={{ flex: 1 }}>{l}</code>
            <Copy text={l} />
          </div>
        ))}
    </div>
  );
}
export default function Notes({ ctx, c }: { ctx: Context; c: Card }) {
  const refs = ctx.cards.filter(
    (x) =>
      x.id !== c.id &&
      ["knowledge", "engineering"].includes(parent(x.type)) &&
      (x.details + "\n" + x.extra).toLowerCase().includes("[[" + c.name.toLowerCase() + "]]"),
  );
  return (
    <div className={"u-stack" + (c.type === "note" ? " note-content" : "")}>
      {c.type === "note" && !c.details.trim() && !c.extra.trim() && (
        <p className="u-muted">{uiText("Тази бележка е празна.")}</p>
      )}
      {c.details && <Reader text={c.details} ctx={ctx} />}
      {c.extra &&
        (c.type === "sheet" ? <Sheet text={c.extra} ctx={ctx} /> : <Reader text={c.extra} ctx={ctx} />)}
      {refs.length > 0 && (
        <div className="u-line">
          <b>{uiText("Позовавания")}</b>
          {refs.map((x) => (
            <button className="s-link" key={x.id} onClick={() => visit(ctx, x)}>
              {x.name}
            </button>
          ))}
        </div>
      )}
      <Recovery ctx={ctx} versions={c.id} />
    </div>
  );
}
