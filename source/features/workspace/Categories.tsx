"use client";

import { Pencil, Tags } from "lucide-react";
import { targets, add, visit } from "./navigation";
import { Title } from "../shared/Title";
import { t as uiText } from "@/i18n";
import { LinkList, Connections } from "../shared/Connections";
import { OrderButton } from "../shared/ordering";
import { Tile } from "../shared/Tile";
import { ButtonIcon } from "../shared/ButtonIcon";
import { Empty } from "../shared/Empty";
import type { Context } from "./context";

type Ctx = { ctx: Context };

export function Categories({ ctx, detail }: Ctx & { detail: string }) {
  const category = ctx.categories.find((c) => c.id === detail);
  const list = targets(ctx);
  const ids = (id: string) => list.filter((t) => t.group === id).map((t) => t.id);
  const create = () => add(ctx, "category");
  if (category)
    return (
      <>
        <Title
          extra={
            <button className="s-btn" onClick={() => ctx.open({ type: "record", entry: category })}>
              <Pencil size={16} />
              {uiText("Редактирай")}
            </button>
          }
        >
          {category.name}
        </Title>
        <div className="s-panel">
          <div className="u-line">
            {ctx.categories
              .filter((x) => x.parent === category.id || x.id === category.parent)
              .map((x) => (
                <button key={x.id} className="s-btn" onClick={() => visit(ctx, x)}>
                  {x.id === category.parent ? "↑ " : "↳ "}
                  {x.name}
                </button>
              ))}
          </div>
          <LinkList
            ctx={ctx}
            ids={ids(category.id)}
            empty={uiText("Избери тази категория при редакция на приложение, проект, учебна пътека или запис.")}
          />
        </div>
        <Connections id={category.id} ctx={ctx} />
      </>
    );
  return (
    <>
      <Title
        button={uiText("Нова категория")}
        action={create}
        extra={<OrderButton ctx={ctx} list={ctx.categories} scope="categories" title={uiText("Категории")} />}
      >
        {uiText("Категории")}
      </Title>
      <p className="s-learning-note">
        {uiText("Групирай приложения, проекти, пътеки и записи от различни раздели по обща тема.")}
      </p>
      {ctx.categories.length ? (
        <div className="x-grid">
          {ctx.categories.map((c) => (
            <Tile
              key={c.id}
              title={c.name}
              icon={<Tags />}
              tone={c.tone}
              sub={
                (ctx.categories.find((x) => x.id === c.parent)?.name || uiText("Записи")) +
                " · " +
                ids(c.id).length
              }
              go={() => visit(ctx, c)}
              actions={
                <ButtonIcon
                  label={uiText("Редактирай · ") + c.name}
                  click={() => ctx.open({ type: "record", entry: c })}
                >
                  <Pencil size={16} />
                </ButtonIcon>
              }
            />
          ))}
        </div>
      ) : (
        <Empty action={create} label={uiText("Създай категория")}>
          {uiText("Създай първата си категория, например „Подготовка за интервю“.")}
        </Empty>
      )}
    </>
  );
}
