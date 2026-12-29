"use client";

import { type Lab, type Topic, looseLab, newTopic } from "@/shared/labs/labTree";
import { Connections } from "../core/Connections";
import type { Context } from "../core/context";
import { t } from "../i18n";
import { Collection } from "../resources/Collection";
import { ResourceActions } from "../resources/ResourceActions";
import { ExpandableDescription } from "../ui/ExpandableDescription";
import { CardTime } from "../ui/RecordTime";
import { edit } from "./common";
import { LabCards } from "./LabCards";

export function Library({ ctx, byFolder, folder }: { ctx: Context; byFolder: boolean; folder?: Lab }) {
  const labs = [...ctx.labs.topics].sort((a, b) => Number(!!b.pin) - Number(!!a.pin));
  const text = (lab: Topic) =>
    [
      lab.name,
      lab.details,
      ...(lab.tags ?? []).map((tag) => "#" + tag),
      ...ctx.labs.items(lab.id).map((c) => c.name),
    ].join(" ");
  return (
    <section className="lb-page">
      <Collection
        key={folder?.id ?? ""}
        ctx={ctx}
        section="labs"
        items={labs}
        folder={folder}
        byFolder={byFolder}
        title={t("Лабове")}
        allLabel={t("Всички лабове")}
        defaultOrder="Закачените първо"
        create={{ label: t("Нов лаб"), run: (id) => edit(ctx, newTopic(id ?? looseLab)) }}
        paths={{ all: "", folders: "folders", folder: (id) => id }}
        text={text}
        actions={folder && <ResourceActions detail ctx={ctx} item={folder} />}
        about={
          folder && (
            <>
              <CardTime createdAt={folder.created} />
              {folder.details && (
                <ExpandableDescription className="lb-description">
                  <p>{folder.details}</p>
                </ExpandableDescription>
              )}
            </>
          )
        }
        empty="Създай първия си лаб"
      >
        {(items) => <LabCards ctx={ctx} labs={items} />}
      </Collection>
      {folder && <Connections linkInMenu ctx={ctx} id={folder.id} />}
    </section>
  );
}
