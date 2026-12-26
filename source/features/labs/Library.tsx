"use client";

import { FlaskConical, Layers3, ArrowRight } from "lucide-react";
import { Title } from "../shared/Title";
import { t as uiText } from "@/i18n";
import { edit, Empty, count, activityCount, Edit } from "./common";
import { newLab } from "@/domain/labs/labTree";
import type { Context } from "../workspace/context";

type Props = { ctx: Context };

export function Library({ ctx }: Props) {
  const { labs } = ctx;
  return (
    <section className="lb-page">
      <Title button={uiText("Нов лаб")} action={() => edit(ctx, newLab())}>
        {uiText("Labs")}
      </Title>
      {!labs.labs.length ? (
        <Empty
          icon={<FlaskConical />}
          title={uiText("Създай първия си лаб")}
          text={uiText("Започни с област като „Систем дизайн“. Вътре подреди темите си и добави практическите дейности към всяка от тях.")}
        />
      ) : (
        <div className="lb-grid">
          {labs.labs.map((l) => {
            const children = labs.children(l.id);
            const total = children.reduce((n, t) => n + labs.items(t.id).length, 0);
            return (
              <article className="s-panel lb-box" key={l.id}>
                <button
                  onClick={() => ctx.go("labs", l.id)}
                  className="lb-open"
                  aria-label={uiText("Отвори лаб · ") + l.name}
                >
                  <span className="lb-emblem">
                    <FlaskConical />
                  </span>
                  <strong>{l.name}</strong>
                  {l.details && <span className="lb-summary">{l.details}</span>}
                  <span className="lb-count">
                    <Layers3 size={16} />
                    {count(children.length, uiText("тема"), uiText("теми"))} <i /> {activityCount(total)}
                    <ArrowRight size={18} />
                  </span>
                </button>
                <div className="lb-edit">
                  <Edit ctx={ctx} node={l} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
