"use client";

import { ArrowDownUp, Grid2X2, LayoutGrid, Rows3 } from "lucide-react";
import { groups, labels, type Kind } from "@/shared/workspace/catalog";
import { defaultLibrarySize, librarySizes } from "@/shared/workspace/model";
import type { Context } from "../core/context";
import { pageNames } from "../core/pages";
import { add, targets } from "../core/navigation";
import { effectiveGraph } from "../core/relations";
import { t } from "../i18n";
import { Collection, ViewChoice } from "../resources/Collection";
import { ResourceActionMenu } from "../resources/ResourceActions";
import { CardTile } from "./CardTile";
import { sizeNames } from "./LibrarySize";

const types = groups.knowledge;
const allLabels: Partial<Record<Kind, string>> = {
  sheet: "Всички справочници",
  note: "Всички бележки",
  book: "Всички книги",
  resource: "Всички ресурси",
  exercise: "Всички упражнения",
};
const sizeIcons = { large: Grid2X2, medium: LayoutGrid, small: Rows3 };

/** The first linked record of every card. */
function firstLinks(ctx: Context) {
  const links = new Map<string, { name: string; run: () => void }>();
  const byId = new Map(targets(ctx).map((target) => [target.id, target]));
  for (const [a, b] of effectiveGraph(ctx).pairs) {
    const first = byId.get(a),
      second = byId.get(b);
    if (!first || !second) continue;
    if (!links.has(a)) links.set(a, second);
    if (!links.has(b)) links.set(b, first);
  }
  return links;
}

/** The address is `<type>`, `<type>~folders` or `<type>~<folder>`. */
export function KnowledgeLibrary({ ctx, detail }: { ctx: Context; detail: string }) {
  const [route, place = ""] = detail.split("~");
  const type = types.find((kind) => kind === route);
  const base = type ?? "all";
  const folder = ctx.folders.find((f) => f.id === place);
  // The address of a deleted folder opens the list of folders.
  const byFolder = !folder && !!place;
  const items = ctx.cards.filter((c) => (type ? c.type === type : types.includes(c.type)));
  const title = t(type ? labels[type][0] : pageNames.knowledge);
  const links = firstLinks(ctx);
  const size = ctx.prefs.librarySize ?? defaultLibrarySize;
  const { saving } = ctx.api;
  return (
    <Collection
      ctx={ctx}
      section="knowledge"
      items={items}
      folder={folder}
      byFolder={byFolder}
      title={title}
      allLabel={t((type && allLabels[type]) ?? "Всички записи")}
      defaultOrder="Ръчен ред"
      create={{
        label: t(type ? labels[type][2] : "Нов запис"),
        run: (id) => add(ctx, type ?? "note", id),
      }}
      paths={{ all: base, folders: base + "~folders", folder: (id) => base + "~" + id }}
      text={(c) =>
        [
          c.name,
          c.details,
          t(labels[c.type][1]),
          ...(c.tags ?? []).map((tag) => "#" + tag),
          // The filter must not reveal answers.
          c.type === "exercise" ? "" : c.extra,
          ...c.steps.map((s) => s.name),
        ].join(" ")
      }
      before={
        <nav className="collection-types" aria-label={t("Вид запис")}>
          {(["all", ...types] as const).map((kind) => (
            <button
              type="button"
              key={kind}
              aria-current={kind === base ? "page" : undefined}
              onClick={() => ctx.go("knowledge", kind + (byFolder ? "~folders" : ""))}
            >
              {t(kind === "all" ? "Всички" : labels[kind][0])}
            </button>
          ))}
        </nav>
      }
      actions={
        folder && (
          <ResourceActionMenu
            ctx={ctx}
            name={folder.name}
            handlers={{
              edit: () => ctx.open({ type: "folder", entry: folder }),
              delete: () => ctx.open({ type: "folder", entry: folder, removing: true }),
            }}
            labels={{ edit: "Преименувай" }}
          />
        )
      }
      customView={size !== defaultLibrarySize}
      view={(close) => (
        <>
          {items.length > 1 && (
            <button
              type="button"
              onClick={() => {
                close();
                ctx.open({ type: "order", scope: "cards", list: items, title });
              }}
            >
              <ArrowDownUp aria-hidden="true" />
              {t("Промени ръчния ред")}
            </button>
          )}
          <b>{t("Размер на картите")}</b>
          {librarySizes.map((value) => {
            const Icon = sizeIcons[value];
            return (
              <ViewChoice
                key={value}
                on={value === size}
                disabled={saving}
                choose={() => {
                  close();
                  if (value !== size) void ctx.api.store({ ...ctx.prefs, librarySize: value }, "");
                }}
              >
                <Icon aria-hidden="true" />
                {t(sizeNames[value])}
              </ViewChoice>
            );
          })}
        </>
      )}
      empty="Все още няма записи тук."
    >
      {(cards) => (
        <div className="x-grid" data-library-size={size}>
          {cards.map((c) => (
            <CardTile key={c.id} ctx={ctx} item={c} link={links.get(c.id)} />
          ))}
        </div>
      )}
    </Collection>
  );
}
