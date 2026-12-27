"use client";

import { Title } from "../ui/Title";
import { t } from "../i18n";
import { edit } from "./common";
import { newTopic, looseLab } from "@/shared/labs/labTree";
import { LabList } from "./Topics";
import type { Context } from "../workspace/context";
export function Library({ ctx }: { ctx: Context }) {
  return (
    <section className="lb-page">
      <Title button={t("Нов лаб")} action={() => edit(ctx, newTopic(looseLab))}>
        {t("Лабове")}
      </Title>
      <LabList ctx={ctx} />
    </section>
  );
}
