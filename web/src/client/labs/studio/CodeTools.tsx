"use client";
import { t as uiText } from "../../i18n";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Editor, { loader, type OnMount } from "@monaco-editor/react";
import { preview } from "@/shared/labs/types";
if (typeof window !== "undefined")
  loader.config({ paths: { vs: window.location.origin + "/monaco/vs" } });
const parts = ["Документ", "HTML", "CSS", "JS"] as const;
const languages = ["html", "html", "css", "javascript"];
function block(value: string, n: number) {
  const tag = ["", "body", "style", "script"][n];
  const re = [
    null,
    /<body\b[^>]*>([\s\S]*?)<\/body\s*>/i,
    /<style\b[^>]*>([\s\S]*?)<\/style\s*>/i,
    /<script(?![^>]*(?:\bsrc\s*=|application\/json))\b[^>]*>([\s\S]*?)<\/script\s*>/i,
  ][n];
  const m = re?.exec(value);
  if (!n || (!m && n === 1)) return { text: value, merge: (s: string) => s };
  if (m) {
    const a = m.index + m[0].indexOf(">") + 1;
    return { text: m[1], merge: (s: string) => value.slice(0, a) + s + value.slice(a + m[1].length) };
  }
  const insert = value.search(n === 2 ? /<\/head>/i : /<\/body>/i);
  return {
    text: "",
    merge: (s: string) => {
      const fragment = "<" + tag + ">\n" + s + "\n</" + tag + ">";
      return insert < 0
        ? value + "\n" + fragment
        : value.slice(0, insert) + fragment + value.slice(insert);
    },
  };
}
const hook = `<script>(()=>{let count=0;function emit(level,args){if(count++>80)return;parent.postMessage({summitLog:true,text:(level+' '+args.map(v=>{try{return typeof v==='string'?v:JSON.stringify(v)}catch{return String(v)}}).join(' ')).slice(0,1200)},'*')}for(const key of ['log','warn','error','info']){console[key]=(...args)=>emit(key,args)}addEventListener('error',e=>emit('error',[e.message,e.lineno]));addEventListener('unhandledrejection',e=>emit('error',[String(e.reason)]))})();<\/script>`;
function Run({ value }: { value: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [lines, list] = useState<string[]>([]),
    [code, update] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      list([]);
      update(value);
    }, 500);
    return () => clearTimeout(timer);
  }, [value]);
  useEffect(() => {
    function log(e: MessageEvent) {
      if (
        e.source === ref.current?.contentWindow &&
        e.data?.summitLog === true &&
        typeof e.data.text === "string"
      )
        list((a) => (a.length < 80 ? [...a, e.data.text.slice(0, 1200)] : a));
    }
    window.addEventListener("message", log);
    return () => window.removeEventListener("message", log);
  }, []);
  return (
    <div className="u-run">
      <iframe
        title={uiText("Преглед на живо")}
        ref={ref}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        allow="camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'"
        srcDoc={preview(hook + code)}
      />
      <pre className="u-console">
        {uiText("Конзола ·")}{" "}{lines.length}
        {"\n"}
        {lines.join("\n")}
      </pre>
    </div>
  );
}
export default function CodeTools({
  value,
  change,
  disabled,
  save,
  select,
  dirty,
}: {
  value: string;
  change: (v: string) => void;
  disabled: boolean;
  save: () => void;
  select: (s: string) => void;
  dirty: boolean;
}) {
  const [n, tab] = useState(0),
    [live, toggle] = useState(false),
    [plain, plainText] = useState(false),
    [msg, info] = useState("");
  const cur = block(value, n),
    editor = useRef<Parameters<OnMount>[0] | null>(null),
    area = useRef<HTMLTextAreaElement>(null);
  const saveRef = useRef(() => {});
  useLayoutEffect(() => {
    saveRef.current = () => {
      if (dirty && !disabled && value.trim()) save();
    };
  }, [dirty, disabled, value, save]);
  function selected() {
    const e = editor.current,
      a = area.current,
      s = e?.getSelection();
    const text = a
      ? a.value.slice(a.selectionStart, a.selectionEnd)
      : s
        ? e?.getModel()?.getValueInRange(s)
        : "";
    if (!text?.trim() || !value.includes(text)) info(uiText("Маркирай откъс от запазения код."));
    else {
      select(text);
      info("");
    }
  }
  async function format() {
    const current = value;
    try {
      const [p, html, css, babel, estree] = await Promise.all([
        import("prettier/standalone"),
        import("prettier/plugins/html"),
        import("prettier/plugins/postcss"),
        import("prettier/plugins/babel"),
        import("prettier/plugins/estree"),
      ]);
      const s = await p.format(cur.text, {
        parser: n === 3 ? "babel" : languages[n],
        plugins: [html, css, babel, estree.default ?? estree],
      });
      if ((editor.current?.getValue() ?? area.current?.value) === cur.text && current === value)
        change(cur.merge(s));
      info("");
    } catch {
      info(uiText("Провери синтаксиса преди форматиране."));
    }
  }
  async function zip() {
    const { zipSync, strToU8 } = await import("fflate");
    const bytes = zipSync({
      "index.html": strToU8(value),
      "style.css": strToU8(block(value, 2).text),
      "script.js": strToU8(block(value, 3).text),
      "README.txt": strToU8(
        uiText("index.html е самостоятелната версия. style.css и script.js са отделни копия на първите вградени блокове."),
      ),
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([Uint8Array.from(bytes)], { type: "application/zip" }));
    a.download = "summit-lab.zip";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  return (
    <div className="u-code">
      <div className="u-line u-tools">
        {parts.map((p, i) => (
          <button
            type="button"
            className="s-link"
            key={uiText(p)}
            aria-pressed={i === n}
            onClick={() => {
              tab(i);
              info("");
            }}
          >
            {uiText(p)}
          </button>
        ))}
        <button className="s-link" onClick={() => toggle(!live)} aria-pressed={live}>
          {uiText("На живо")}
        </button>
        <button className="s-link" disabled={disabled} onClick={format}>
          {uiText("Формат")}
        </button>
        <button
          className="s-link"
          onClick={selected}
          title={uiText("Изпрати само маркирания код с въпроса")}
          disabled={disabled || dirty}
        >
          {uiText("Към чата")}
        </button>
        <button className="s-link" onClick={zip}>
          ZIP
        </button>
        <button
          className="s-link"
          onClick={() => {
            editor.current = null;
            plainText(!plain);
          }}
        >
          {plain ? "Monaco" : uiText("Текст")}
        </button>
      </div>
      {msg && <small role="status">{msg}</small>}
      <div className={"u-edit" + (live ? " split" : "")}>
        {plain ? (
          <textarea
            className="ls-source"
            ref={area}
            aria-label={uiText("Код")}
            readOnly={disabled}
            value={cur.text}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "s") {
                e.preventDefault();
                saveRef.current();
              }
            }}
            onChange={(e) => change(cur.merge(e.target.value))}
          />
        ) : (
          <div style={{ minWidth: 0, minHeight: 0, overflow: "hidden" }}>
            <Editor
              key={n}
              value={cur.text}
              language={languages[n]}
              theme="vs-dark"
              loading={<small>{uiText("Зареждане на Monaco…")}</small>}
              options={{
                automaticLayout: true,
                ariaLabel: uiText("Код на платното"),
                readOnly: disabled,
                minimap: { enabled: false },
                fontSize: 14,
                wordWrap: "on",
                tabSize: 2,
                scrollBeyondLastLine: false,
                quickSuggestions: true,
              }}
              onChange={(s) => {
                if (!disabled && s !== undefined && s !== cur.text) change(cur.merge(s));
              }}
              onMount={(e, m) => {
                editor.current = e;
                e.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.KeyS, () => saveRef.current());
              }}
            />
          </div>
        )}
        {live && <Run value={value} />}
      </div>
    </div>
  );
}
