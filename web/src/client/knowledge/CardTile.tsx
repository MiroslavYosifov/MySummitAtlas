"use client";

import { CardTime } from "../ui/RecordTime";

import { type Card, parent, labels, statuses } from "@/shared/workspace/catalog";
import { cardIcons } from "../ui/icons";
import { totals } from "@/shared/workspace/model";
import { displayDate } from "../i18n/format";
import { markdownPreview } from "../ui/markdownPreview";
import { LibraryCard } from "./LibraryCard";
import { Tile } from "../ui/Tile";
import { t as uiText } from "../i18n";
import { visit } from "../core/navigation";
import { ResourceActions } from "../resources/ResourceActions";
import { Meter } from "../ui/Meter";
import type { Context } from "../core/context";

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
        actions={<ResourceActions ctx={ctx} item={c} />}
        category={category?.name}
        open={() => visit(ctx, c)}
        edit={() => ctx.open({ type: "record", entry: c })}
      />
    );
  }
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
      actions={<ResourceActions ctx={ctx} item={c} />}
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
