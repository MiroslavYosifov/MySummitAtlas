"use client";

import type { ReactNode } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CodeXml,
  Columns3,
  Copy,
  Ellipsis,
  Grid2x2,
  History,
  ImageIcon,
  Link2,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  RotateCcw,
  Target,
  Trash2,
} from "lucide-react";
import type { CanvasSummary, LabState, Version } from "@/shared/labs/types";
import { t as uiText } from "../../i18n";
import { ButtonIcon } from "../../ui/ButtonIcon";
import { Menu } from "../../ui/Menu";
import { shortDate } from "./formatDate";

const icons = [Columns3, Grid2x2, Target];

// The list is ordered by last change. Ranking by ID keeps each icon in place when that order changes.
function CanvasIcon({ id, items }: { id: string; items: CanvasSummary[] }) {
  const Icon = icons[items.filter((item) => item.canvas < id).length % icons.length];
  return (
    <span className="ls-dock-icon" aria-hidden="true">
      <Icon size={18} />
    </span>
  );
}

function versionCount({ count, current }: CanvasSummary) {
  if (!count) return uiText("Няма версии");
  if (count === 1) return uiText("1 версия");
  return uiText("{n} версии, отворена е {current}")
    .replace("{n}", String(count))
    .replace("{current}", String(current));
}

export function CanvasDock({
  state,
  version,
  busy,
  full,
  linked,
  pictured,
  picture,
  load,
  selectVersion,
  restart,
  expand,
  show,
  copyAddress,
  duplicate,
  settings,
}: {
  state: LabState;
  version?: Version;
  busy: boolean;
  full: boolean;
  linked: string;
  pictured: string;
  picture?: () => void;
  load: (canvas: string) => void;
  selectVersion: (n: number) => void;
  restart?: () => void;
  expand: () => void;
  show: (panel: "code" | "versions") => void;
  copyAddress: () => void;
  duplicate: () => void;
  settings: (kind: "create" | "rename" | "remove") => void;
}) {
  const { active, items } = state;
  const versions = active?.versions ?? [];
  const position = versions.findIndex((v) => v.n === version?.n);
  const last = versions.at(-1)?.n;
  const limit = items.length >= 12;

  // Full screen leaves the visualization uncovered apart from the way out.
  if (full)
    return (
      <div className="ls-dock ls-dock-full">
        <ButtonIcon label={uiText("Пусни отначало")} disabled={!restart} click={() => restart?.()}>
          <RotateCcw size={18} />
        </ButtonIcon>
        <ButtonIcon label={uiText("Изход от цял екран")} click={expand}>
          <Minimize2 size={18} />
        </ButtonIcon>
      </div>
    );

  const actions = (close: () => void) => {
    const item = (icon: ReactNode, label: string, run: () => void, disabled = false, extra = "") => (
      <button
        type="button"
        className={"ls-dock-action " + extra}
        disabled={disabled}
        onClick={() => {
          close();
          run();
        }}
      >
        {icon}
        {label}
      </button>
    );
    return (
      <>
        {item(<RotateCcw />, uiText("Пусни отначало"), () => restart?.(), !restart, "ls-dock-phone")}
        {item(<Maximize2 />, uiText("Цял екран"), expand, false, "ls-dock-phone")}
        {item(<CodeXml />, uiText("Виж кода"), () => show("code"))}
        {item(<History />, uiText("История на версиите"), () => show("versions"), !active)}
        {item(<Pencil />, uiText("Преименувай"), () => settings("rename"), busy || !active)}
        {item(<ImageIcon />, uiText("Направи снимка на лаба"), () => picture?.(), busy || !picture)}
        {item(<Link2 />, uiText("Копирай връзка"), copyAddress, busy || !active)}
        {item(<Copy />, uiText("Направи копие"), duplicate, busy || !active || limit)}
        {item(
          <Trash2 />,
          uiText("Изтрий визуализацията"),
          () => settings("remove"),
          busy || !active,
          "ls-dock-danger",
        )}
      </>
    );
  };

  return (
    <div className="ls-dock" role="group" aria-label={uiText("Меню на визуализацията")}>
      <div className="ls-dock-picker">
        <Menu
          className="ls-dock-name"
          label={uiText("Смени визуализацията")}
          button={
            <>
              {active && <CanvasIcon id={active.canvas} items={items} />}
              <b>{active?.title ?? uiText("Визуализации")}</b>
              <ChevronUp size={16} />
            </>
          }
        >
          {(close) => (
            <>
              {items.map((item) => (
                <button
                  type="button"
                  key={item.canvas}
                  className="ls-dock-row"
                  aria-current={item.canvas === active?.canvas || undefined}
                  disabled={busy}
                  onClick={() => {
                    close();
                    if (item.canvas !== active?.canvas) load(item.canvas);
                  }}
                >
                  <CanvasIcon id={item.canvas} items={items} />
                  <span>
                    <b>{item.title}</b>
                    <small>{versionCount(item)}</small>
                  </span>
                </button>
              ))}
              {items.length > 0 && <hr />}
              <button
                type="button"
                className="ls-dock-action ls-dock-new"
                disabled={busy || limit}
                onClick={() => {
                  close();
                  settings("create");
                }}
              >
                <Plus />
                {uiText("Нова визуализация")}
              </button>
              <div className="ls-dock-phone">{actions(close)}</div>
            </>
          )}
        </Menu>
      </div>
      {version && (
        <div className="ls-dock-versions">
          <ButtonIcon
            label={uiText("Предишна версия")}
            disabled={busy || position <= 0}
            click={() => selectVersion(versions[position - 1].n)}
          >
            <ChevronLeft size={19} />
          </ButtonIcon>
          <Menu
            className="ls-dock-version"
            label={uiText("Избери версия")}
            button={
              <>
                <span className="ls-dock-long">
                  {uiText("Версия {n} от {total}")
                    .replace("{n}", String(version.n))
                    .replace("{total}", String(last))}
                </span>
                <span className="ls-dock-short">
                  {version.n}/{last}
                </span>
              </>
            }
          >
            {(close) =>
              [...versions].reverse().map((v) => (
                <button
                  type="button"
                  key={v.n}
                  className="ls-dock-row"
                  aria-current={v.n === version.n || undefined}
                  disabled={busy}
                  onClick={() => {
                    close();
                    if (v.n !== version.n) selectVersion(v.n);
                  }}
                >
                  <span>
                    <b>
                      {uiText("Версия")} {v.n}
                    </b>
                    <small title={v.label}>{v.label}</small>
                  </span>
                  <time dateTime={new Date(v.time).toISOString()}>{shortDate(v.time)}</time>
                </button>
              ))
            }
          </Menu>
          <ButtonIcon
            label={uiText("Следваща версия")}
            disabled={busy || position >= versions.length - 1}
            click={() => selectVersion(versions[position + 1].n)}
          >
            <ChevronRight size={19} />
          </ButtonIcon>
        </div>
      )}
      <div className="ls-dock-tools">
        <ButtonIcon label={uiText("Пусни отначало")} disabled={!restart} click={() => restart?.()}>
          <RotateCcw size={18} />
        </ButtonIcon>
        <ButtonIcon label={uiText("Цял екран")} click={expand}>
          <Maximize2 size={18} />
        </ButtonIcon>
        <Menu label={uiText("Опции")} button={<Ellipsis size={19} />}>
          {actions}
        </Menu>
      </div>
      {active && linked === active.canvas && (
        <span className="ls-dock-copied" role="status">
          <Check size={15} />
          {uiText("Връзката е копирана")}
        </span>
      )}
      {active && pictured === active.canvas && (
        <span className="ls-dock-copied" role="status">
          <Check size={15} />
          {uiText("Снимката на лаба е сменена")}
        </span>
      )}
    </div>
  );
}
