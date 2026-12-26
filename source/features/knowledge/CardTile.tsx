"use client";

import { Sparkles, PinOff, Pin, Pencil, Trash2 } from "lucide-react";
import { type Card, parent, labels, statuses } from "@/domain/workspace/catalog";
import { cardIcons } from "../shared/icons";
import { totals, displayDate } from "@/domain/workspace/model";
import { Tile } from "../shared/Tile";
import { t as uiText } from "@/i18n";
import { visit } from "../workspace/navigation";
import { supportsStudio } from "@/domain/labs/labTree";
import { ButtonIcon } from "../shared/ButtonIcon";
import { studioPath } from "@/domain/labs/paths";
import { Meter } from "../shared/Meter";
import type { Context } from "../workspace/context";

type Ctx = { ctx: Context };

export function CardTile({ ctx, item: c }: Ctx & { item: Card }) {
  const Icon = cardIcons[c.type];
  const lab = parent(c.type) === "labs";
  const stats = totals(c.steps);
  const category = ctx.categories.find((x) => x.id === c.group);
  return (
    <Tile
      icon={<Icon />}
      title={c.name}
      sub={[uiText(labels[c.type][1]), category?.name, ...(c.tags || []).map((t) => "#" + t)]
        .filter(Boolean)
        .join(" · ")}
      tone={c.tone}
      details={c.details
        .replace(/```\w*|^#+\s+|\*\*|\[\[|\]\]/gm, "")
        .replace(/\s+/g, " ")
        .slice(0, 320)}
      go={() => visit(ctx, c)}
      actions={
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
      }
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
            <span className="s-link">{c.type === "simulator" ? uiText("Отвори в AI студио") : uiText("Отвори")}</span>
          )}
        </>
      }
    >
      {!!stats.total && <Meter value={stats.percent} tone={c.tone} />}
    </Tile>
  );
}
