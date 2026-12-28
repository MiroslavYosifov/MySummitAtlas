"use client";

import { useRef, useEffect, useState } from "react";
import { call } from "./client";
import { t as uiText } from "../i18n";

export function useDraft<T>(
  key: string,
  initial: T,
  value: T,
  apply: (v: T) => void,
  disabled = false,
  flushOnLeave = false,
) {
  const pendingDraft = useRef<null | (() => void)>(null);
  useEffect(
    () => () => {
      if (flushOnLeave) pendingDraft.current?.();
    },
    [flushOnLeave],
  );
  const id = "draft-" + key;
  const [draft, set] = useState<{ id: string; value: T } | null>(null);
  const [saved, report] = useState<{ id: string; content: string; message: string } | null>(null);
  const content = JSON.stringify(value);
  const dirty = JSON.stringify(initial) !== content;
  // A draft that matches what is on screen has nothing left to restore.
  const found = !disabled && draft?.id === id && JSON.stringify(draft.value) !== content ? draft : null;
  const theory = key.startsWith("theory-");
  const status =
    saved?.id === id && saved.content === content
      ? saved.message
      : uiText("Запазване на черновата…");
  const queue = useRef(Promise.resolve()),
    closed = useRef(false),
    timer = useRef(0);
  useEffect(() => {
    let alive = true;
    closed.current = false;
    if (!disabled)
      call<{ value: T } | null>("?id=" + encodeURIComponent(id))
        .then((d) => {
          if (alive && !closed.current) {
            set(
              d && JSON.stringify(d.value) !== JSON.stringify(initial)
                ? { id, value: d.value }
                : null,
            );
          }
        })
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id, disabled]);
  function clear() {
    closed.current = true;
    clearTimeout(timer.current);
    set(null);
    report({ id, content, message: "" });
    queue.current = queue.current.then(() => call("", { op: "forget", id })).catch(() => {});
  }
  useEffect(() => {
    pendingDraft.current = null;
    if (disabled || !dirty) return;
    closed.current = false;
    const save = () => {
      pendingDraft.current = null;
      clearTimeout(timer.current);
      if (closed.current) return;
      queue.current = queue.current
        .then(() => call("", { op: "draft", id, data: { value } }))
        .then(() => {
          if (!closed.current) report({ id, content, message: uiText("Черновата е запазена") });
        })
        .catch(() => {
          if (!closed.current) report({ id, content, message: uiText("Черновата не е запазена") });
        });
    };
    pendingDraft.current = save;
    timer.current = window.setTimeout(save, 850);
    window.addEventListener("pagehide", save);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("pagehide", save);
    };
  }, [id, value, content, dirty, disabled]);
  return {
    clear,
    hasDraft: !!found && !dirty,
    canRestore: !!found,
    bar:
      found && (!theory || !dirty) ? (
        <div className="u-line u-hint">
          {theory ? (
            <span>
              {uiText(
                initial
                  ? "Виждаш запазената теория. Има и отделна чернова."
                  : "Има чернова на теорията. Още няма запазен текст.",
              )}{" "}
              {uiText(
                "Отвори черновата за редакция или я изтрий. Запазената версия ще се промени само при запис.",
              )}
            </span>
          ) : (
            uiText("Има чернова")
          )}
          <button
            type="button"
            className="s-link"
            onClick={() => {
              apply(found.value);
              set(null);
            }}
          >
            {uiText(theory ? "Отвори черновата" : "Възстанови")}
          </button>
          <button type="button" className="s-link" onClick={clear}>
            {uiText(theory ? "Изтрий черновата" : "Забрави")}
          </button>
        </div>
      ) : !disabled && dirty && status ? (
        <small role="status" className="u-muted">
          {theory && <>{uiText("Редактираш чернова.")} </>}
          {status}
        </small>
      ) : null,
  };
}
