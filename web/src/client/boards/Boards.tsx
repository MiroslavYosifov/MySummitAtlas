"use client";

import { LayoutDashboard, Pencil, Plus } from "lucide-react";
import type { Context } from "../workspace/context";
import { widgetTitle } from "./widgetTitle";
import { Dashboard } from "./Dashboard";
import { add, visit } from "../workspace/navigation";
import { Title } from "../ui/Title";
import { t as uiText } from "../i18n";
import { OrderButton } from "../ui/ordering";
import { Tile } from "../ui/Tile";
import { ButtonIcon } from "../ui/ButtonIcon";

export function Boards({ ctx, detail }: { ctx: Context; detail: string }) {
  const current = ctx.boards.find((b) => b.id === detail);
  if (current) return <Dashboard ctx={ctx} b={current} key={current.id} />;
  const make = () => add(ctx, "board");
  return (
    <>
      <Title
        button={uiText("Ново табло")}
        action={make}
        extra={<OrderButton ctx={ctx} scope="boards" title={uiText("Табла")} list={ctx.boards} />}
      >
        {uiText("Моите табла")}
      </Title>
      <p className="s-learning-note">
        {uiText("Подреди задачите, ресурсите и напредъка си в общ изглед. Можеш да избереш всяко табло за начален екран.")}
      </p>
      <div className="x-grid">
        {ctx.boards.map((b) => (
          <Tile
            key={b.id}
            title={b.name}
            tone={b.tone}
            icon={<LayoutDashboard />}
            sub={ctx.prefs.start === b.id ? uiText("Начален екран") : uiText("Уиджети · ") + b.widgets.length}
            details={b.widgets
              .slice(0, 5)
              .map(widgetTitle)
              .join(" · ")}
            actions={
              <ButtonIcon
                label={uiText("Редактирай · ") + b.name}
                click={() => ctx.open({ type: "record", entry: b })}
              >
                <Pencil size={16} />
              </ButtonIcon>
            }
            go={() => visit(ctx, b)}
            foot={<span className="s-link">{uiText("Отвори таблото")}</span>}
          />
        ))}
        <button className="s-add-project" onClick={make}>
          <Plus size={22} />
          {uiText("Създай табло")}
        </button>
      </div>
    </>
  );
}
