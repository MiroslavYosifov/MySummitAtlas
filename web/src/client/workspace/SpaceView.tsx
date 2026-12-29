"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { groups, type Kind, labels } from "@/shared/workspace/catalog";
import { LabLibrary } from "../labs/LabLibrary";
import { CardTile } from "../knowledge/CardTile";
import { CardView } from "../knowledge/CardView";
import { KnowledgeLibrary } from "../knowledge/KnowledgeLibrary";
import { projectRecordOwner, projectRecordPath } from "@/shared/domain/recordLinks";
import { Projects } from "../projects/Projects";
import { Title } from "../ui/Title";
import { t as uiText } from "../i18n";
import { add } from "../core/navigation";
import { Menu } from "../ui/Menu";
import { cardIcons } from "../ui/icons";
import { pageNames } from "../core/pages";
import { OrderButton } from "../core/ordering";
import { Empty } from "../ui/Empty";
import type { Context } from "../core/context";

type Ctx = { ctx: Context };

export function SpaceView({ ctx, page, detail }: Ctx & { page: keyof typeof groups; detail: string }) {
  const [max, show] = useState(36);
  const types: readonly Kind[] = groups[page];
  if (page === "labs")
    return (
      <LabLibrary
        detail={detail}
        ctx={ctx}
        renderCard={(c) => <CardView key={c.id} c={c} ctx={ctx} />}
      />
    );
  if (page === "engineering") {
    const old = ctx.cards.find((c) => c.id === detail && (c.type === "decision" || c.type === "doc"));
    if (old && (old.type === "decision" || old.type === "doc")) {
      const p = projectRecordOwner(old, ctx.projects, ctx.graph);
      if (p)
        return (
          <Projects key={p.id} ctx={ctx} project={p} detail={projectRecordPath(p.id, old.type, old.id)} />
        );
    }
    return (
      <>
        <Title
          extra={
            <button className="s-btn accent" data-tutorial-id="project-create" onClick={ctx.addProject}>
              <Plus size={16} /> {uiText("Нов проект")}
            </button>
          }
        >
          {uiText("Проекти")}
        </Title>
        <Projects ctx={ctx} />
      </>
    );
  }
  const item = ctx.cards.find((x) => x.id === detail && types.includes(x.type));
  if (item) return <CardView c={item} ctx={ctx} />;
  if (page === "knowledge") return <KnowledgeLibrary ctx={ctx} detail={detail} />;
  const cards = ctx.cards.filter((c) => types.includes(c.type));
  return (
    <>
      <Title
        extra={
          <>
            {cards.length > 1 && (
              <OrderButton ctx={ctx} list={cards} scope="cards" title={uiText(pageNames[page])} />
            )}
            <div data-tutorial-id="record-create">
              <Menu
                label={uiText("Добави запис")}
                className="s-btn accent"
                button={
                  <>
                    <Plus size={16} />
                    {uiText("Нов запис")}
                  </>
                }
              >
                {(close) =>
                  types.map((k) => {
                    const Icon = cardIcons[k];
                    return (
                      <button
                        key={k}
                        onClick={() => {
                          close();
                          add(ctx, k);
                        }}
                      >
                        <Icon />
                        {uiText(labels[k][1])}
                      </button>
                    );
                  })
                }
              </Menu>
            </div>
          </>
        }
      >
        {uiText(pageNames[page])}
      </Title>
      {cards.length > 0 && (
        <div className="x-grid">
          {cards.slice(0, max).map((c) => (
            <CardTile key={c.id} ctx={ctx} item={c} />
          ))}
        </div>
      )}
      {max < cards.length && (
        <button className="s-btn" onClick={() => show(max + 36)}>
          {uiText("Още записи ·")} {cards.length - max}
        </button>
      )}
      {!cards.length && <Empty>{uiText("Все още няма записи тук.")}</Empty>}
    </>
  );
}
