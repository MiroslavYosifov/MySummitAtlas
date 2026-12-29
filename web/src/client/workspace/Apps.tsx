"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import type { Context } from "../core/context";
import { Head } from "../ui/PageHead";
import { t as uiText } from "../i18n";
import { groupNames } from "@/shared/workspace/model";
import { OrderButton } from "../core/ordering";
import { AppCard } from "./AppCard";
import { Empty } from "../ui/Empty";

export function Apps({ ctx }: { ctx: Context }) {
  const [category, set] = useState("Всички");
  const [rows, layout] = useState(false);
  const [text, change] = useState("");
  const list = ctx.apps.filter(
    (a) =>
      (category === "Всички" ||
        category ===
          (a.group.startsWith("category-")
            ? "Други"
            : a.group) ||
        (category === "Любими" && a.star)) &&
      (a.name + " " + a.url).toLowerCase().includes(text.trim().toLowerCase()),
  );
  return (
    <>
      <Head name={uiText("Приложения")} button={uiText("Ново приложение")} action={ctx.addApp} />
      <div className="s-filterbar">
        <div className="s-tabs">
          {["Всички", "Любими", ...groupNames].map((k) => (
            <button
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const app = ctx.apps.find((a) => a.id === e.dataTransfer.getData("summit/app"));
                if (app && k !== "Всички")
                  void ctx.api.store(k === "Любими" ? { ...app, star: true } : { ...app, group: k });
              }}
              key={k}
              className={k === category ? "chosen" : ""}
              onClick={() => set(k)}
            >
              {ctx.categories.find((c) => c.id === k)?.name || uiText(k)}
            </button>
          ))}
        </div>
        <div className="s-inline-search">
          <Search size={17} />
          <input
            value={text}
            placeholder={uiText("Филтрирай…")}
            aria-label={uiText("Филтрирай приложенията")}
            onChange={(e) => change(e.target.value)}
          />
        </div>
      </div>
      <div className="x-tools">
        <button className="s-link" onClick={() => layout(!rows)}>
          {rows ? uiText("Карти") : uiText("Списък")}
        </button>
        <OrderButton ctx={ctx} scope="apps" list={ctx.apps} title={uiText("Приложения")} />
      </div>
      <div className={rows ? "u-app-list" : "s-app-grid library"}>
        {list.map((a) => (
          <AppCard key={a.id} ctx={ctx} app={a} full />
        ))}
      </div>
      {!list.length && (
        <Empty
          label={uiText("Всички приложения")}
          action={() => {
            change("");
            set("Всички");
          }}
        >
          {uiText("Няма приложения с този филтър.")}
        </Empty>
      )}
    </>
  );
}
