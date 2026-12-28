"use client";

import { linkedLessons } from "./LabStatus";
import { useEffect, useRef, useState } from "react";
import { Ellipsis, Pencil, Link2, ChevronLeft, Pin, PinOff, Share2 } from "lucide-react";
import { StudioPage } from "./studio/StudioEntry";
import { labLocation, studioPath } from "./paths";
import { ShareDialog } from "../sharing/ShareButton";

import { Contours } from "../ui/Contours";
import { Menu } from "../ui/Menu";
import { FocusAction } from "../workspace/Focus";
import { targets } from "../workspace/navigation";
import { effectiveGraph } from "../workspace/relations";
import { type Topic } from "@/shared/labs/labTree";
import { card, linked, type Card } from "@/shared/workspace/catalog";
import { edit } from "./common";
import { t as uiText } from "../i18n";
import { idFor } from "@/shared/workspace/model";
import type { Context } from "../workspace/context";

type Props = { ctx: Context; topic: Topic };

export function LabPin({ ctx, topic }: Props) {
  const label = uiText(topic.pin ? "Откачи" : "Закачи");
  return (
    <button
      className="s-ib lab-pin"
      aria-label={label + " · " + topic.name}
      title={label}
      aria-pressed={!!topic.pin}
      disabled={ctx.api.saving}
      onClick={() => ctx.api.store({ ...topic, pin: !topic.pin }, "")}
    >
      {topic.pin ? <PinOff size={17} /> : <Pin size={17} />}
    </button>
  );
}

// Older labs can have several independent sets of canvases and chat histories.
export function TopicPage({ ctx, topic, selected, detail }: Props & { selected?: Card; detail: string }) {
  const items = ctx.labs.items(topic.id);
  const current = selected ?? items.find((c) => c.type === "simulator") ?? items[0];
  const location = labLocation(ctx.labs, topic.id);
  const lesson = linkedLessons(ctx).get(topic.id);
  const backLabel = uiText("Назад към ") + location.label;
  const name = topic.created ? topic.name : uiText(topic.name);
  const records = new Map(targets(ctx).map((x) => [x.id, x]));
  const links = linked(effectiveGraph(ctx), topic.id).flatMap((id) => records.get(id) ?? []);
  const [newSlot, setNewSlot] = useState<HTMLElement | null>(null);
  const [sharing, share] = useState(false);
  return (
    <section className="lb-page lb-topic-page">
      <header className="lab-head">
        <button
          type="button"
          className="lab-logo"
          aria-label="MySummitAtlas"
          title={uiText("Начало")}
          onClick={() => ctx.go("home")}
        >
          <img src="/favicon.svg" alt="" width="28" height="28" />
        </button>
        <button
          type="button"
          className="s-ib"
          aria-label={backLabel}
          title={backLabel}
          onClick={() => ctx.go("labs", location.back)}
        >
          <ChevronLeft size={20} />
        </button>
        <div className="lab-title">
          <h1 title={name}>{name}</h1>
          {lesson ? (
            <button
              type="button"
              title={uiText("Към темата") + " · " + lesson.name}
              onClick={() => ctx.go("learning", lesson.path)}
            >
              <span className="lab-contour">
                <Contours total={2} variant={1} dot />
              </span>
              <span>{lesson.name}</span>
            </button>
          ) : (
            <small>{topic.details || uiText("Без връзка с тема")}</small>
          )}
        </div>
        {items.length > 1 && (
          <select
            className="u-input lab-source"
            aria-label={uiText("AI визуализация")}
            value={current.id}
            onChange={(e) => ctx.go("labs", studioPath(items.find((c) => c.id === e.target.value)))}
          >
            {items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <Menu
          className="lab-menu lab-links"
          label={uiText("Свързани") + " · " + links.length}
          button={
            <>
              <Link2 size={17} />
              <span>{uiText("Свързани")}</span>
              {links.length}
            </>
          }
        >
          {(close) => (
            <>
              {links.map((x) => (
                <button
                  type="button"
                  key={x.id}
                  onClick={() => {
                    close();
                    x.run();
                  }}
                >
                  <x.icon />
                  <span>
                    {x.name}
                    <small>{x.label}</small>
                  </span>
                </button>
              ))}
              {!links.length && <p>{uiText("Няма свързани записи.")}</p>}
              <hr />
              <button
                type="button"
                onClick={() => {
                  close();
                  ctx.open({ type: "connect", id: topic.id });
                }}
              >
                <Link2 />
                {uiText("Промени връзките")}
              </button>
            </>
          )}
        </Menu>
        <Menu className="s-ib lab-menu" label={uiText("Опции")} button={<Ellipsis size={20} />}>
          {(close) => (
            <>
              <button
                type="button"
                onClick={() => {
                  close();
                  edit(ctx, topic);
                }}
              >
                <Pencil />
                {uiText("Редактирай")}
              </button>
              <button
                type="button"
                onClick={() => {
                  close();
                  share(true);
                }}
              >
                <Share2 />
                {uiText("Сподели")}
              </button>
              <button
                type="button"
                disabled={ctx.api.saving}
                onClick={() => {
                  close();
                  void ctx.api.store({ ...topic, pin: !topic.pin }, "");
                }}
              >
                {topic.pin ? <PinOff /> : <Pin />}
                {uiText(topic.pin ? "Откачи" : "Закачи")}
              </button>
              <FocusAction ctx={ctx} id={topic.id} close={close} />
            </>
          )}
        </Menu>
        <span className="lab-new-slot" ref={setNewSlot} />
      </header>
      {sharing && <ShareDialog target={topic.id} name={topic.name} close={() => share(false)} />}
      {current ? (
        <StudioPage ctx={ctx} detail={selected ? detail : studioPath(current)} newSlot={newSlot} />
      ) : (
        <StartStudio ctx={ctx} topic={topic} />
      )}
    </section>
  );
}

// Create the backing record once for a new or previously empty lab.
function StartStudio({ ctx, topic }: Props) {
  const started = useRef(false);
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (started.current || ctx.api.saving || failed) return;
    started.current = true;
    const entry = { ...card(idFor("card"), "simulator", topic.name, topic.details), topicId: topic.id };
    void ctx.api.store(entry, "").then((ok) => {
      if (!ok) {
        started.current = false;
        fail(true);
      }
    });
  }, [ctx.api, topic, failed]);
  return failed ? (
    <button className="s-btn" onClick={() => fail(false)}>
      {uiText("Опитай отново.")}
    </button>
  ) : (
    <p role="status">{uiText("Зареждане на студиото…")}</p>
  );
}
