"use client";

import { type ReactNode, useState } from "react";
import { BookOpen, Cpu, SquareCheck, Plus, Search } from "lucide-react";
import { type Topic, type TopicTab, activityTab, topicPath } from "@/domain/labs/labTree";
import { card, type Card, labels } from "@/domain/workspace/catalog";
import { studioPath } from "@/domain/labs/paths";
import { LabTrail } from "./LabTrail";
import { Title } from "../shared/Title";
import { Edit } from "./common";
import { t as uiText } from "@/i18n";
import { Theory } from "./Theory";
import { cardIcons } from "../shared/icons";
import { idFor } from "@/domain/workspace/model";
import { OrderButton } from "../shared/ordering";
import type { Context } from "../workspace/context";

type Props = { ctx: Context };

type TopicProps = Props & {
  topic: Topic;
  tab: TopicTab;
  tile: (card: Card) => ReactNode;
};

const tabs = [
  { id: "theory", name: "Теория", Icon: BookOpen },
  { id: "simulation", name: "Симулация", Icon: Cpu },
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
  return (
    <section className="lb-page">
      <LabTrail ctx={ctx} topic={topic} />
      <Title extra={<Edit ctx={ctx} node={topic} />}>{topic.name}</Title>
      {topic.details && <p className="lb-description">{topic.details}</p>}

      <nav className="lb-tabs" aria-label={uiText("Раздели на темата")}>
        {tabs.map(({ id, name, Icon }) => {
          const count =
            id === "theory" ? 0 : id === "simulation" ? sims.length : items.length - sims.length;
          return (
            <button
              key={id}
              onClick={() => select(id)}
              aria-current={tab === id ? "page" : undefined}
            >
              <Icon size={17} />
              {uiText(name)}
              {count > 0 && <small aria-hidden="true">{count}</small>}
            </button>
          );
        })}
      </nav>
      {children ??
        (tab === "theory" ? (
          <Theory ctx={ctx} topic={topic} />
        ) : (
          <Activities key={tab} ctx={ctx} topic={topic} tab={tab} tile={tile} />
        ))}
    </section>
  );
}

function Activities({ ctx, topic, tab, tile }: TopicProps) {
  const [q, set] = useState(""),
    [max, more] = useState(36);
  const all = ctx.labs.items(topic.id).filter((c) => activityTab(c) === tab);
  const type = tab === "simulation" ? "simulator" : "exercise";
  const Icon = cardIcons[type];
  const title = type === "simulator" ? uiText("Симулации") : uiText("Упражнения");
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
      x.type === "exercise" ? x.moreQuestions?.map((row) => row.question).join(" ") : x.extra,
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
        <h2>{type === "simulator" ? uiText("Все още няма симулации") : uiText("Все още няма упражнения")}</h2>
        <p>
          {type === "simulator"
            ? uiText("Създай симулация и отвори платното ѝ в AI студиото.")
            : uiText("Събери въпросите и отговорите по темата в едно упражнение.")}
        </p>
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
              aria-label={uiText("Търси в темата")}
              placeholder={uiText("Търси в темата…")}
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
