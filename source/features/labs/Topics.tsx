"use client";

import { LibraryBig, BookOpen, ChevronRight } from "lucide-react";
import { type Lab, newTopic } from "@/domain/labs/labTree";
import { LabTrail } from "./LabTrail";
import { Title } from "../shared/Title";
import { t as uiText } from "@/i18n";
import { edit, Edit, Empty, activityCount } from "./common";
import { groups, labels } from "@/domain/workspace/catalog";
import { cardIcons } from "../shared/icons";
import type { Context } from "../workspace/context";

type Props = { ctx: Context };

export function Topics({ ctx, lab }: Props & { lab: Lab }) {
  const topics = ctx.labs.children(lab.id);
  return (
    <section className="lb-page">
      <LabTrail ctx={ctx} lab={lab} />
      <Title
        button={uiText("Нова тема")}
        action={() => edit(ctx, newTopic(lab.id))}
        extra={<Edit ctx={ctx} node={lab} />}
      >
        {lab.name}
      </Title>
      {lab.details && <p className="lb-description">{lab.details}</p>}
      {!topics.length ? (
        <Empty
          icon={<LibraryBig />}
          title={uiText("Добави първата тема")}
          text={uiText("Всяка тема има теория, симулации и упражнения.")}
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
                  aria-label={uiText("Отвори тема · ") + t.name}
                  onClick={() => ctx.go("labs", t.id)}
                >
                  <span className="lb-number">{String(i + 1).padStart(2, "0")}</span>
                  <span className="lb-name">
                    <strong>{t.name}</strong>
                    {t.details && <span className="lb-summary">{t.details}</span>}
                    <small>{activityCount(items.length)}</small>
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
    </section>
  );
}
