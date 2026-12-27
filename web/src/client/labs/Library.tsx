"use client";

import { CardTime } from "../ui/RecordTime";
import { Folder, FolderPlus } from "lucide-react";
import { Title } from "../ui/Title";
import { t } from "../i18n";
import { edit } from "./common";
import { newLab, newTopic, looseLab } from "@/shared/labs/labTree";
import { LabList } from "./Topics";
import type { Context } from "../workspace/context";
export function Library({ ctx }: { ctx: Context }) {
  const folders = ctx.labs.labs.filter(
    (l) => l.id !== looseLab || l.created || ctx.labs.children(l.id).some((t) => !t.created),
  );
  return (
    <section className="lb-page">
      <Title
        button={t("Нов лаб")}
        action={() => edit(ctx, newTopic(looseLab))}
        extra={
          <button className="s-btn" onClick={() => edit(ctx, newLab())}>
            <FolderPlus size={16} />
            {t("Нова папка")}
          </button>
        }
      >
        {t("Лабове")}
      </Title>
      {!!folders.length && (
        <div className="u-line lab-folders">
          {folders.map((f) => (
            <button className="s-btn" key={f.id} title={f.details} onClick={() => ctx.go("labs", f.id)}>
              <Folder size={16} />
              <span>
                {f.created ? f.name : t(f.name)} · {ctx.labs.children(f.id).length}
                {!!f.created && <CardTime createdAt={f.created} />}
              </span>
            </button>
          ))}
        </div>
      )}
      <LabList ctx={ctx} />
    </section>
  );
}
