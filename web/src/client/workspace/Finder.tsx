"use client";

import { useState, useRef, type ReactNode, useMemo, useDeferredValue, useEffect } from "react";
import { Plus, ListTodo, BookText, Network, PanelsTopLeft, Search } from "lucide-react";
import Fuse from "fuse.js";
import type { Context } from "../core/context";
import { type Page, pageNames } from "../core/pages";
import { simAppID, simID, stageBG } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";
import { add, visit } from "../core/navigation";
import { newTopic,looseLab } from "@/shared/labs/labTree";
import { Sign } from "../ui/Sign";
import { labels, parent } from "@/shared/workspace/catalog";
import { code } from "@/shared/plan/model";
import { collectDecisions } from "@/shared/domain/planning";
import { studyPath } from "@/shared/domain/lessons";
import { lessonTree } from "@/shared/workspace/lessonTree";
import { Dialog } from "../ui/Dialog";
import { Empty } from "../ui/Empty";

export function Finder({ ctx, go }: { ctx: Context; go: (page: Page) => void }) {
  const [query, set] = useState(""),
    [selected, pick] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const { apps, projects, courses, tasks, api, visitProject, visitCourse } = ctx;
  type Result = {
    key: string;
    title: string;
    keywords?: string;
    category: string;
    symbol: ReactNode;
    do: () => void;
  };
  const results = useMemo<Result[]>(
    () => [
      ...(
        [
          [uiText(projects.some(p=>!p.archived)?"Нова задача · Alt T":"Нов проект"), () => ctx.addTask()],
          [uiText("Нова бележка · Alt N"), () => add(ctx, "note")],
          [uiText("Нов лаб"), () => ctx.open({ type: "labNode", entry: newTopic(looseLab) })],
          [uiText("Добави приложение"), ctx.addApp],
          [uiText("Настройки · Кошче и архив"), () => ctx.open({ type: "settings" })],
        ] as [string, () => void][]
      ).map(([title, doIt]) => ({
        title,
        do: doIt,
        key: title,
        symbol: <Plus />,
        category: uiText("Действие"),
      })),
      ...[...ctx.labs.labs.filter(l=>l.created), ...ctx.labs.topics].map((x) => ({
        key: x.id,
        title: x.created?x.name:uiText(x.name),
        keywords:
          x.details + " " + (x.kind === "topic" ? [ctx.labs.labOf(x)?.name, x.theory].join(" ") : ""),
        category: x.kind === "lab" ? uiText("Папка") : uiText("Лаб") + (ctx.labs.labOf(x)?.created?" · " + ctx.labs.labOf(x)?.name:""),
        symbol: <Sign item={x} />,
        do: () => visit(ctx, x),
      })),
      ...ctx.folders.map((f) => ({
        key: f.id,
        title: f.name,
        category: uiText("Папка") + " · " + uiText("База знания"),
        symbol: <Sign item={f} />,
        do: () => ctx.go("knowledge", "all~" + f.id),
      })),
      ...apps.map((a) => ({
        key: a.id,
        title: a.name,
        keywords: [
          a.group,
          ctx.categories.find((c) => c.id === a.group)?.name || "",
          a.url,
          a.id === simAppID ? "Simulation Editor Planner" : "",
        ].join(" "),
        category: uiText("Приложение"),
        symbol: <Sign item={a} />,
        do: () => {
          ctx.open(null);
          if (ctx.prefs.external && a.id !== simAppID)
            window.open(a.url, "_blank", "noopener,noreferrer");
          else window.location.assign(a.url);
        },
      })),
      ...[...ctx.cards, ...ctx.boards].map((x) => ({
        key: x.id,
        title: x.name,
        category: x.kind === "card" ? uiText(labels[x.type][1]) : uiText("Табло"),
        symbol: <Sign item={x} />,
        keywords:
          x.kind === "card"
            ? [
                x.details,
                ...(parent(x.type) === "labs" ? [ctx.labs.topicOf(x)?.name] : []),
                ...(x.tags || []),
                x.type === "exercise" ? x.moreQuestions?.map((q) => q.question).join(" ") : x.extra,
                x.steps.map((s) => s.name).join(" "),
              ].join(" ")
            : x.kind === "board"
              ? x.widgets.map((w) => w.name + " " + w.details).join(" ")
              : "",
        do: () => visit(ctx, x),
      })),
      ...projects.map((p) => ({
        key: p.id,
        title: p.name,
        keywords: p.details + " " + (p.id === simID ? "SimPlan" : ""),
        category: uiText("Проект"),
        symbol: <Sign item={p} />,
        do: () => visitProject(p),
      })),
      ...courses.map((c) => ({
        key: c.id,
        title: c.name,
        keywords: c.details,
        category: uiText("Обучение"),
        symbol: <Sign item={c} />,
        do: () => visitCourse(c),
      })),
      ...tasks.map((t) => ({
        key: t.project + "-" + t.id,
        title: t.title,
        keywords:
          (t.project === simID ? code(Number(t.id)) : "") +
          " " +
          (t.project === simID
            ? api.data.snapshot.plan.tasks.find((x) => String(x.id) === t.id)?.notes || ""
            : t.notes || "") +
          " " +
          t.summary +
          " " +
          uiText(stageBG[t.status]) +
          " " +
          (projects.find((p) => p.id === t.project)?.name || ""),
        category: uiText("Задача"),
        symbol: <ListTodo />,
        do: () => ctx.open({ type: "task", entry: t }),
      })),
      ...courses.flatMap((c) => {
        const tree = lessonTree(c.lessons);
        return tree.ordered.map((l) => ({
          key: c.id + "-" + l.id,
          title: l.name,
          category: [uiText("Тема"), c.name, ...tree.ancestors(l).map(x => x.name)].join(" / "),
          symbol: <BookText />,
          do: () => ctx.go("learning", studyPath(c.id, l.id)),
        }));
      }),
      ...collectDecisions(projects).map((d) => ({
        key: d.project + "-d-" + d.id,
        title: d.title,
        keywords: d.projectName + " " + d.summary + " " + d.rationale,
        category: uiText("Решение · ") + d.projectName,
        symbol: <Network />,
        do: () => ctx.go("engineering", d.project + "~decisions~" + d.id),
      })),
      ...(Object.keys(pageNames) as Page[]).filter((k) => k !== "tasks" && k !== "categories").map((k) => ({
        key: k,
        title: uiText(pageNames[k]),
        category: uiText("Раздел"),
        symbol: <PanelsTopLeft />,
        do: () => go(k),
      })),
    ],
    [ctx, go, apps, projects, courses, tasks, api.data.snapshot.plan.tasks, visitCourse, visitProject],
  );
  const indexer = useMemo(
    () =>
      new Fuse(results, {
        keys: [{ name: "title", weight: 3 }, "keywords", "category"],
        threshold: 0.34,
        ignoreLocation: true,
        minMatchCharLength: 2,
      }),
    [results],
  );
  const q = useDeferredValue(query.toLocaleLowerCase().trim());
  const exact = q
    ? results
        .filter((r) =>
          (r.title + " " + (r.keywords || "") + " " + r.category).toLocaleLowerCase().includes(q),
        )
        .sort(
          (a, b) =>
            Number(b.title.toLowerCase().startsWith(q)) - Number(a.title.toLowerCase().startsWith(q)),
        )
    : [];
  const matches = q
    ? [
        ...new Set([
          ...exact,
          ...(q.length > 2 && exact.length < 20
            ? indexer.search(q, { limit: 30 }).map((x) => x.item)
            : []),
        ]),
      ].slice(0, 80)
    : results.filter(
        (r) =>
          r.category === uiText("Действие") ||
          r.category === uiText("Проект") ||
          r.category === uiText("Обучение") ||
          apps.some((a) => a.id === r.key && a.star),
      );
  const index = Math.min(selected, Math.max(0, matches.length - 1));
  useEffect(() => {
    box.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" });
  }, [index, query]);
  return (
    <Dialog title={uiText("Търсене и действия")} close={() => ctx.open(null)}>
      <div className="s-searchfield">
        <Search size={20} />
        <input
          aria-label={uiText("Търси навсякъде")}
          data-start
          autoComplete="off"
          placeholder={uiText("Търси във всички раздели…")}
          value={query}
          onChange={(e) => {
            set(e.target.value);
            pick(0);
          }}
          onKeyDown={(e) => {
            if (!matches.length) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              pick((index + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
            }
            if (e.key === "Enter") {
              e.preventDefault();
              if (q === query.toLocaleLowerCase().trim()) matches[index].do();
            }
          }}
        />
      </div>
      <div className="s-search-caption" aria-live="polite">
        {!q ? uiText("Бърз достъп") : matches.length === 1 ? uiText("1 резултат") : matches.length + uiText(" резултата")}
      </div>
      <div className="s-results" role="listbox" aria-label={uiText("Резултати")} ref={box}>
        {matches.map((r, i) => (
          <button role="option" aria-selected={i === index} key={r.key} onClick={r.do}>
            <span className="s-search-glyph">{r.symbol}</span>
            <b>{r.title}</b>
            <small>{r.category}</small>
          </button>
        ))}
        {!matches.length && <Empty>{uiText("Няма съвпадения. Опитай с друга дума.")}</Empty>}
      </div>
    </Dialog>
  );
}
