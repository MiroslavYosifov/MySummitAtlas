"use client";
import type { ReactNode } from "react";
import { Lightbulb } from "lucide-react";
import type { Topic } from "@/shared/labs/labTree";
import { BlockEditor } from "../knowledge/BlockEditor";
import { t } from "../i18n";
import type { Context } from "../workspace/context";
import { card } from "@/shared/workspace/catalog";
import { idFor } from "@/shared/workspace/model";

export function Theory({
  ctx,
  topic,
  navigation,
}: {
  ctx: Context;
  topic: Topic;
  navigation: ReactNode;
}) {
  const original = topic.theory || "";
  return (
    <BlockEditor
      key={topic.id}
      ctx={ctx}
      original={original}
      name={topic.name}
      draftKey={"theory-" + topic.id}
      navigation={navigation}
      commit={async (text) =>
        !!(await ctx.api.store({ ...topic, theory: text }, t("Теорията е запазена")))
      }
      sidebar={(dirty) => (
        <>
          {" "}
          <div className="ex-divider" />
          <b>
            <Lightbulb size={16} /> {t("Готов ли си за практика?")}
          </b>
          <p>{t("Превърни теорията във въпроси.")}</p>
          <button
            className="s-btn"
            disabled={ctx.api.saving || dirty || !original.trim()}
            onClick={() =>
              ctx.open({
                type: "record",
                entry: {
                  ...card(idFor("card"), "exercise"),
                  topicId: topic.id,
                  lessonRef: topic.lessonRef,
                },
                generate: true,
              })
            }
          >
            {t("Генерирай въпроси")}
          </button>
          {dirty && <small>{t("Запази теорията, за да използваш последните промени.")}</small>}
        </>
      )}
    />
  );
}
