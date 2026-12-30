"use client";

import { lazy, Suspense } from "react";
import type { Modal, Context } from "../core/context";
import { WidgetEditor } from "../boards/WidgetEditor";
import { Editor } from "../editors/Editor";
import { PickList } from "../editors/PickList";
import { RecordEditor } from "../knowledge/RecordEditor";
import { QuickAdd } from "../knowledge/QuickAdd";
import { isQuickCard } from "../knowledge/quickRecord";
import { LabNodeEditor } from "../labs/LabNodeEditor";
import { PlanEditor } from "../projects/PlanEditor";
import { ConnectDialog } from "../core/Connections";
import { OrderDialog } from "../core/ordering";
import { FolderEditor, MoveDialog } from "../resources/Folders";
import { FocusPicker } from "./Focus";
import { Finder } from "./Finder";

const FilmDialog = lazy(() => import("../film/FilmDialog"));
const TutorialManager = lazy(() => import("../tutorial/Manage"));

export function ModalHost({ ctx, modal }: { ctx: Context; modal: Modal }) {
  return modal.type === "focus" ? <FocusPicker ctx={ctx} candidate={modal.candidate}/> : modal.type === "search" ? (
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
      link={modal.link}
      removing={modal.removing}
    />
  ) : modal.type === "record" && !modal.generate && isQuickCard(modal.entry) &&
    !ctx.api.data.library.items.some((item) => item.id === modal.entry.id) ? (
    <QuickAdd key={modal.entry.id} ctx={ctx} entry={modal.entry} link={modal.link} study={modal.study} />
  ) : modal.type === "record" ? (
    <RecordEditor ctx={ctx} generate={modal.generate} entry={modal.entry} link={modal.link} removing={modal.removing} study={modal.study} />
  ) : modal.type === "folder" ? (
    <FolderEditor
      key={modal.entry.id}
      ctx={ctx}
      entry={modal.entry}
      removing={modal.removing}
      pendingTopic={modal.pendingTopic}
      link={modal.link}
    />
  ) : modal.type === "move" ? (
    <MoveDialog key={modal.item.id} ctx={ctx} item={modal.item} />
  ) : modal.type === "tutorial" ? (
    <Suspense>
      <TutorialManager ctx={ctx} />
    </Suspense>
  ) : modal.type === "film" ? (
    <Suspense>
      <FilmDialog close={() => ctx.open(null)} />
    </Suspense>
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
