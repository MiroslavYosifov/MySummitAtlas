"use client";

import { CardTime } from "../ui/RecordTime";

import { markdownPreview } from "../ui/markdownPreview";
import { ShareButton } from "../sharing/ShareButton";

import { FocusMenu } from "../workspace/Focus";
import { type ReactNode, useState } from "react";
import { LayoutGrid, BookOpen, ChartNoAxesCombined, SquareCheck, Plus, Search } from "lucide-react";
import { type Topic } from "@/shared/labs/labTree";
import { type TopicTab, activityTab, topicPath, studioPath } from "./paths";
import { card, type Card, labels } from "@/shared/workspace/catalog";
import { LabTrail } from "./LabTrail";
import { Connections } from "../ui/Connections";
import { Title } from "../ui/Title";
import { Edit } from "./common";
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
  { id: "overview", name: "Общ преглед", Icon: LayoutGrid },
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
  const navigation = (
    <nav className="lb-tabs" aria-label={uiText("Раздели на лаба")}>
      {tabs.map(({ id, name, Icon }) => {
        const count =
          id === "overview" || id === "theory"
            ? 0
            : id === "simulation"
              ? sims.length
              : items.length - sims.length;
        return (
          <button key={id} onClick={() => select(id)} aria-current={tab === id ? "page" : undefined}>
            <Icon size={17} />
            {uiText(name)}
            {count > 0 && <small aria-hidden="true">{count}</small>}
          </button>
        );
      })}
    </nav>
  );
  return (
    <section className="lb-page lb-topic-page">
      <LabTrail ctx={ctx} topic={topic} />
      <Title
        extra={
          <>
            <Edit ctx={ctx} node={topic} />
            <ShareButton target={topic.id} name={topic.name} />
            <FocusMenu ctx={ctx} id={topic.id} />
          </>
        }
      >
        {topic.created ? topic.name : uiText(topic.name)}
      </Title>
      {!!topic.created && <CardTime createdAt={topic.created} />}
      {topic.details && <p className="lb-description">{topic.details}</p>}
      {tab !== "theory" && navigation}
      {children ??
        (tab === "overview" ? (
          <div className="lab-overview">
            {tabs.slice(1).map(({ id, name, Icon }) => (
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
          <Theory ctx={ctx} topic={topic} navigation={navigation} />
        ) : tab === "exercise" ? (
          <Exercises ctx={ctx} topic={topic} />
        ) : (
          <Activities key={tab} ctx={ctx} topic={topic} tab={tab} tile={tile} />
        ))}
      {!children && (tab === "overview" || tab === "theory") && (
        <Connections ctx={ctx} id={topic.id} theory={tab === "theory"} />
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
