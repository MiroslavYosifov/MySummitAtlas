"use client";

import { CardTime } from "../ui/RecordTime";

import { Sparkles, PinOff, Pin, Pencil, Trash2 } from "lucide-react";
import { type Card, parent, labels, statuses } from "@/shared/workspace/catalog";
import { cardIcons } from "../ui/icons";
import { totals } from "@/shared/workspace/model";
import { displayDate } from "../workspace/dates";
import { markdownPreview } from "../ui/markdownPreview";
import { LibraryCard } from "./LibraryCard";
import { Tile } from "../ui/Tile";
import { t as uiText } from "../i18n";
import { visit } from "../workspace/navigation";
import { supportsStudio, studioPath } from "../labs/paths";
import { ButtonIcon } from "../ui/ButtonIcon";
import { Meter } from "../ui/Meter";
import type { Context } from "../workspace/context";

type Ctx = { ctx: Context };

export function CardTile({
  ctx,
  item: c,
  link,
}: Ctx & { item: Card; link?: { name: string; run: () => void } }) {
  const Icon = cardIcons[c.type];
  const lab = parent(c.type) === "labs";
  const stats = totals(c.steps);
  const category = ctx.categories.find((x) => x.id === c.group);
  if (parent(c.type) === "knowledge") {
    return (
      <LibraryCard
        item={c}
        link={link}
        remove={() => ctx.open({ type: "record", entry: c, confirmRemove: true })}
        togglePin={() => ctx.api.store({ ...c, pin: !c.pin })}
        category={category?.name}
        open={() => visit(ctx, c)}
        edit={() => ctx.open({ type: "record", entry: c })}
      />
    );
  }
  const actions = (
    <>
      {supportsStudio(c) && (
        <ButtonIcon label={uiText("AI студио · ") + c.name} click={() => ctx.go("labs", studioPath(c))}>
          <Sparkles size={16} />
        </ButtonIcon>
      )}
      <ButtonIcon
        label={(c.pin ? uiText("Откачи · ") : uiText("Закачи · ")) + c.name}
        click={() => ctx.api.store({ ...c, pin: !c.pin })}
      >
        {c.pin ? <PinOff size={16} /> : <Pin size={16} />}
      </ButtonIcon>
      <ButtonIcon
        label={uiText("Редактирай · ") + c.name}
        click={() => ctx.open({ type: "record", entry: c })}
      >
        <Pencil size={15} />
      </ButtonIcon>
      {lab && (
        <ButtonIcon
          label={uiText("Изтрий · ") + c.name}
          extra="ls-remove"
          disabled={ctx.api.saving}
          click={() => ctx.open({ type: "record", entry: c, confirmRemove: true })}
        >
          <Trash2 size={15} />
        </ButtonIcon>
      )}
    </>
  );
  return (
    <Tile
      icon={<Icon />}
      title={c.name}
      sub={[uiText(labels[c.type][1]), category?.name, ...(c.tags || []).map((t) => "#" + t)]
        .filter(Boolean)
        .join(" · ")}
      tone={c.tone}
      details={markdownPreview(c.details, 320)}
      go={() => visit(ctx, c)}
      actions={actions}
      foot={
        <>
          {statuses[c.type] && <span className="x-state">{uiText(statuses[c.type]![c.status])}</span>}
          {c.date && <span>{displayDate(c.date)}</span>}
          {!!stats.total && (
            <strong>
              {stats.done} / {stats.total} · {stats.percent}%
            </strong>
          )}
          {!stats.total && !statuses[c.type] && (
            <span className="s-link">
              {c.type === "simulator" ? uiText("Отвори в AI студио") : uiText("Отвори")}
            </span>
          )}
        </>
      }
    >
      {lab && <CardTime createdAt={c.createdAt} updatedAt={c.updatedAt} />}
      {!!stats.total && <Meter value={stats.percent} tone={c.tone} />}
    </Tile>
  );
}
