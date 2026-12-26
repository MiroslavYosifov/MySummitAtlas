"use client";

import type { Modal } from "@/domain/workspace/model";
import { WidgetEditor } from "../boards/WidgetEditor";
import { Editor } from "../editors/Editor";
import { PickList } from "../editors/PickList";
import { RecordEditor } from "../knowledge/RecordEditor";
import { LabNodeEditor } from "../labs/LabNodeEditor";
import { PlanEditor } from "../projects/PlanEditor";
import { ConnectDialog } from "../shared/Connections";
import { OrderDialog } from "../shared/ordering";
import type { Context } from "./context";
import { Finder } from "./Finder";

export function ModalHost({ ctx, modal }: { ctx: Context; modal: Modal }) {
  return modal.type === "search" ? (
    <Finder ctx={ctx} go={ctx.go} />
  ) : modal.type === "favorites" || modal.type === "pins" ? (
    <PickList ctx={ctx} pins={modal.type === "pins"} />
  ) : modal.type === "planning" ? (
    <PlanEditor ctx={ctx} modal={modal} />
  ) : modal.type === "labNode" ? (
    <LabNodeEditor
      key={modal.entry.id}
      ctx={ctx}
      entry={modal.entry}
      pendingTopic={modal.pendingTopic}
    />
  ) : modal.type === "record" ? (
    <RecordEditor ctx={ctx} entry={modal.entry} confirmRemove={modal.confirmRemove} study={modal.study} />
  ) : modal.type === "connect" ? (
    <ConnectDialog ctx={ctx} id={modal.id} />
  ) : modal.type === "order" ? (
    <OrderDialog ctx={ctx} m={modal} />
  ) : modal.type === "widget" ? (
    <WidgetEditor ctx={ctx} board={modal.board} initial={modal.widget} />
  ) : (
    <Editor modal={modal} ctx={ctx} />
  );
}
