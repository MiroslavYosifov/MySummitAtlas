"use client";

import { useRef, useEffect, useState } from "react";
import { call } from "./client";
import { t as uiText } from "@/i18n";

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
  const id = "draft-" + key,
    [found, set] = useState<{ value: T } | null>(null),
    [status, tell] = useState("");
  const dirty = JSON.stringify(initial) !== JSON.stringify(value);
  const queue = useRef(Promise.resolve()),
    closed = useRef(false),
    timer = useRef(0);
  useEffect(() => {
    let alive = true;
    closed.current = false;
    set(null);
    tell("");
    if (!disabled)
      call("?id=" + encodeURIComponent(id))
        .then((d) => {
          if (alive && d && JSON.stringify(d.value) !== JSON.stringify(initial)) set(d);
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
    tell("");
    queue.current = queue.current.then(() => call("", { op: "forget", id })).catch(() => {});
  }
  useEffect(() => {
    pendingDraft.current = null;
    if (disabled || !dirty) return;
    closed.current = false;
    tell(uiText("Запазване на черновата…"));
    const save = () => {
      pendingDraft.current = null;
      clearTimeout(timer.current);
      if (closed.current) return;
      queue.current = queue.current
        .then(() => call("", { op: "draft", id, data: { value } }))
        .then(() => {
          if (!closed.current) tell(uiText("Черновата е запазена"));
        })
        .catch(() => tell(uiText("Черновата не е запазена")));
    };
    pendingDraft.current = save;
    timer.current = window.setTimeout(save, 850);
    window.addEventListener("pagehide", save);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("pagehide", save);
    };
  }, [id, value, dirty, disabled]);
  return {
    clear,
    bar: found ? (
      <div className="u-line u-hint">
        {uiText("Има чернова")}{" "}
        <button
          type="button"
          className="s-link"
          onClick={() => {
            apply(found.value);
            set(null);
          }}
        >
          {uiText("Възстанови")}
        </button>
        <button type="button" className="s-link" onClick={clear}>
          {uiText("Забрави")}
        </button>
      </div>
    ) : status && dirty ? (
      <small role="status" className="u-muted">
        {status}
      </small>
    ) : null,
  };
}
