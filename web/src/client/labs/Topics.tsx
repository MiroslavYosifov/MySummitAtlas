"use client";

import { CardTime } from "../ui/RecordTime";

import { useState } from "react";
import { markdownPreview } from "../ui/markdownPreview";
import { LabThumbnail } from "./LabThumbnail";
import { LinkFilter, linkMatches } from "../ui/LinkFilter";
import { LibraryBig, BookOpen, ChevronRight } from "lucide-react";
import { type Lab, newTopic } from "@/shared/labs/labTree";
import { Connections } from "../ui/Connections";
import { LabTrail } from "./LabTrail";
import { Title } from "../ui/Title";
import { t as uiText } from "../i18n";
import { edit, Edit, Empty, activityCount } from "./common";
import { groups, labels } from "@/shared/workspace/catalog";
import { cardIcons } from "../ui/icons";
import type { Context } from "../workspace/context";

type Props = { ctx: Context };

export function Topics({ ctx, lab }: Props & { lab: Lab }) {
  return (
    <section className="lb-page">
      <LabTrail ctx={ctx} lab={lab} />
      <Title
        button={uiText("Нов лаб")}
        action={() => edit(ctx, newTopic(lab.id))}
        extra={<Edit ctx={ctx} node={lab} />}
      >
        {lab.created ? lab.name : uiText(lab.name)}
      </Title>
      {!!lab.created && <CardTime createdAt={lab.created} />}
      {lab.details && <p className="lb-description">{lab.details}</p>}
      <LabList ctx={ctx} folder={lab.id} />
      {!!lab.created && <Connections ctx={ctx} id={lab.id} />}
    </section>
  );
}
export function LabList({ ctx, folder }: Props & { folder?: string }) {
  const [mode, set] = useState("");
  const matches = linkMatches(ctx, mode);
  const topics = (folder ? ctx.labs.children(folder) : ctx.labs.topics).filter((item) => matches(item.id));
  return (
    <>
      <div className="x-line lab-controls">
        <h2>
          {uiText("Лабове")} · {topics.length}
        </h2>
        <LinkFilter value={mode} set={set} />
      </div>
      {!topics.length ? (
        <Empty
          icon={<LibraryBig />}
          title={uiText(mode ? "Няма съвпадения." : "Създай първия си лаб")}
          text={mode ? "" : uiText("Всеки лаб има теория, AI визуализации и упражнения.")}
        />
      ) : (
        <div className="lb-list s-panel">
          {topics.map((t, i) => {
            const items = ctx.labs.items(t.id);
            const types = groups.labs.filter((k) => items.some((c) => c.type === k));
            return (
              <div key={t.id} className="lb-row">
                <button
                  className="lb-topic"
                  aria-label={uiText("Отвори лаб · ") + t.name}
                  onClick={() => ctx.go("labs", t.id + "~overview")}
                >
                  {items.some((item) => item.type === "simulator") ? (
                    <LabThumbnail binary={items.some((item) => item.id === "card-summit-switches")} />
                  ) : (
                    <span className="lb-number">{String(i + 1).padStart(2, "0")}</span>
                  )}
                  <span className="lb-name">
                    <strong>{t.created ? t.name : uiText(t.name)}</strong>
                    {(t.details || t.theory) && (
                      <span className="lb-summary">{markdownPreview(t.details || t.theory)}</span>
                    )}
                    <span className="lab-meta">
                      <small>{activityCount(items.length)}</small>
                      {!!t.created && <CardTime createdAt={t.created} />}
                    </span>
                  </span>
                  <span className="lb-symbols">
                    {t.theory?.trim() && (
                      <span className="s-symbol violet" title={uiText("Теория")}>
                        <BookOpen size={16} />
                      </span>
                    )}
                    {types.map((k) => {
                      const Icon = cardIcons[k];
                      return (
                        <span key={k} className={"s-symbol " + labels[k][3]} title={uiText(labels[k][0])}>
                          <Icon size={16} />
                        </span>
                      );
                    })}
                  </span>
                  <ChevronRight className="lb-arrow" size={18} />
                </button>
                <Edit ctx={ctx} node={t} />
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
