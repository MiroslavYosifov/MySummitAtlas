"use client";

import { labStatus, linkedLessons } from "./LabStatus";

import { markdownPreview } from "../ui/markdownPreview";
import { ShareButton } from "../sharing/ShareButton";

import { Menu } from "../ui/Menu";
import { FocusAction } from "../workspace/Focus";
import { type ReactNode, useState } from "react";
import {
  LayoutGrid,
  Ellipsis,
  Pencil,
  Link2,
  ChevronLeft,
  BookOpen,
  ChartNoAxesCombined,
  SquareCheck,
  Plus,
  Search,
} from "lucide-react";
import { type Topic } from "@/shared/labs/labTree";
import { type TopicTab, activityTab, topicPath, studioPath } from "./paths";
import { card, type Card, labels } from "@/shared/workspace/catalog";

import { Connections } from "../ui/Connections";

import { edit } from "./common";
import { t as uiText } from "../i18n";
import { Exercises } from "./exercises/Exercises";
import { Theory } from "./Theory";
import { cardIcons } from "../ui/icons";
import { idFor } from "@/shared/workspace/model";
import { OrderButton } from "../ui/ordering";
import type { Context } from "../workspace/context";

type Props = { ctx: Context };

type TopicProps = Props & {
  topic: Topic;
  tab: TopicTab;
  tile: (card: Card) => ReactNode;
};

const tabs = [
  { id: "theory", name: "Теория", Icon: BookOpen },
  { id: "simulation", name: "AI визуализация", Icon: ChartNoAxesCombined },
  { id: "exercise", name: "Упражнение", Icon: SquareCheck },
] as const;

export function TopicPage({ ctx, topic, tab, tile, children }: TopicProps & { children?: ReactNode }) {
  const items = ctx.labs.items(topic.id);
  const sims = items.filter((c) => activityTab(c) === "simulation");
  function select(next: TopicTab) {
    if (tab === next) return;
    // A single simulation can open immediately. The studio's back link always opens the list.
    if (next === "simulation" && sims.length === 1 && sims[0].type === "simulator") {
      ctx.go("labs", studioPath(sims[0]), true);
      return;
    }
    ctx.go("labs", topicPath(topic.id, next), true);
  }
  const lesson = linkedLessons(ctx).get(topic.id);
  const folder = ctx.labs.labOf(topic);
  return (
    <section className="lb-page lb-topic-page">
      <header className="lab-head">
        <button
          className="s-ib"
          aria-label={uiText("Лабове")}
          onClick={() => ctx.go("labs", folder?.created ? folder.id : "")}
        >
          <ChevronLeft size={18} />
        </button>
        <div className="lab-title">
          <h1>{topic.created ? topic.name : uiText(topic.name)}</h1>
          {lesson ? (
            <button onClick={() => ctx.go("learning", lesson.path)}>
              {uiText("Към темата")} „{lesson.name}“
            </button>
          ) : (
            <small>{topic.details || uiText("Без връзка с тема")}</small>
          )}
        </div>
        <nav className="lab-nav" aria-label={uiText("Раздели на лаба")}>
          {labStatus(ctx, topic).map((step) => (
            <button
              key={step.id}
              title={step.id === "simulation" ? uiText("AI визуализация") : step.name}
              aria-current={tab === step.id ? "page" : undefined}
              onClick={() => select(step.id)}
            >
              {step.name}
              <small className={step.tone}>{step.value}</small>
            </button>
          ))}
        </nav>
        <ShareButton target={topic.id} name={topic.name} />
        <Menu label={uiText("Опции")} button={<Ellipsis size={18} />}>
          {(close) => (
            <>
              <button
                onClick={() => {
                  close();
                  select("overview");
                }}
              >
                <LayoutGrid />
                {uiText("Общ преглед")}
              </button>
              <button
                onClick={() => {
                  close();
                  edit(ctx, topic);
                }}
              >
                <Pencil />
                {uiText("Редактирай")}
              </button>
              <button
                onClick={() => {
                  close();
                  ctx.open({ type: "connect", id: topic.id });
                }}
              >
                <Link2 />
                {uiText("Промени връзките")}
              </button>
              <FocusAction ctx={ctx} id={topic.id} close={close} />
            </>
          )}
        </Menu>
      </header>
      {children ??
        (tab === "overview" ? (
          <div className="lab-overview" aria-label={uiText("Общ преглед")}>
            {tabs.map(({ id, name, Icon }) => (
              <button type="button" className="s-panel" key={id} onClick={() => select(id)}>
                <Icon size={22} />
                <strong>{uiText(name)}</strong>
                <small>
                  {id === "theory"
                    ? markdownPreview(topic.theory, 160) || uiText("Добави текст")
                    : (id === "simulation" ? sims : items.filter((c) => activityTab(c) === "exercise"))
                        .map((c) => markdownPreview(c.name))
                        .join(" · ") || uiText("Няма записи.")}
                </small>
              </button>
            ))}
          </div>
        ) : tab === "theory" ? (
          <Theory
            ctx={ctx}
            topic={topic}
            navigation={
              <button className="s-btn accent lab-next" onClick={() => select("simulation")}>
                {uiText("Към визуализацията")}
              </button>
            }
          />
        ) : tab === "exercise" ? (
          <Exercises ctx={ctx} topic={topic} />
        ) : (
          <Activities key={tab} ctx={ctx} topic={topic} tab={tab} tile={tile} />
        ))}
      {!children && (tab === "overview" || tab === "theory") && (
        <details className="lab-related">
          <summary>{uiText("Свързани записи")}</summary>
          <Connections ctx={ctx} id={topic.id} theory={tab === "theory"} />
        </details>
      )}
    </section>
  );
}

function Activities({ ctx, topic, tab, tile }: TopicProps) {
  const [q, set] = useState(""),
    [max, more] = useState(36);
  const all = ctx.labs.items(topic.id).filter((c) => activityTab(c) === tab);
  const type = "simulator";
  const Icon = cardIcons[type];
  const title = uiText("AI визуализации");
  const create = () =>
    ctx.open({
      type: "record",
      entry: {
        ...card(idFor("card"), type),
        topicId: topic.id,
        lessonRef: topic.lessonRef,
      },
    });
  const visible = all.filter((x) =>
    [
      x.name,
      x.details,
      uiText(labels[x.type][1]),
      x.extra,
      ...x.steps.map((s) => s.name),
      ctx.categories.find((c) => c.id === x.group)?.name,
      ...(x.tags || []),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  const button = (
    <button className="s-btn accent" onClick={create}>
      <Plus size={17} />
      {uiText(labels[type][2])}
    </button>
  );
  if (!all.length)
    return (
      <div className="lb-empty">
        <div className="lb-emblem">
          <Icon />
        </div>
        <h2>{uiText("Все още няма AI визуализации")}</h2>
        <p>{uiText("Създай интерактивна визуализация в AI студиото.")}</p>
        {button}
      </div>
    );
  return (
    <>
      <div className="x-tools lb-tools">
        <b>{title}</b>
        {all.length > 1 && <OrderButton ctx={ctx} list={all} scope="cards" title={topic.name} />}
        {(all.length > 3 || q) && (
          <div className="s-inline-search">
            <Search size={16} />
            <input
              aria-label={uiText("Търси в лаба")}
              placeholder={uiText("Търси в лаба…")}
              value={q}
              onChange={(e) => set(e.target.value)}
            />
          </div>
        )}
        {button}
      </div>
      <div className="x-grid">{visible.slice(0, max).map(tile)}</div>
      {visible.length > max && (
        <button className="s-btn" onClick={() => more(max + 36)}>
          {uiText("Още дейности")}
        </button>
      )}
      {!visible.length && <p className="u-muted">{uiText("Няма съвпадащи дейности.")}</p>}
    </>
  );
}
