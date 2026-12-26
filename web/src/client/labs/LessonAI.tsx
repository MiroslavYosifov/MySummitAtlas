"use client";
import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { currentLanguage, t } from "../i18n";
import { rates, type Model } from "@/shared/labs/models";
import { LIMIT, money, type Access, type Usage } from "@/shared/labs/types";
import type { LessonInput, LessonResult } from "@/shared/labs/lesson";

type Availability = { access: Access; model: Model; usage: Usage | null };
export function useLessonAI() {
  const [info, report] = useState<Availability | null>(null);
  const [enabled, enable] = useState(false),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const active = useRef<AbortController | null>(null);
  const [refresh, reload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/labs?lesson=access", { cache: "no-store", signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!controller.signal.aborted) report(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) report(null);
      });
    return () => controller.abort();
  }, [refresh]);
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  const ready = info?.access === "ready";
  function cancel() {
    active.current?.abort();
    active.current = null;
    wait(false);
  }
  async function run(input: LessonInput): Promise<LessonResult | null> {
    if (!ready || !enabled || active.current) return null;
    const controller = new AbortController();
    active.current = controller;
    wait(true);
    warn("");
    try {
      const response = await fetch("/api/labs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          op: "lesson",
          request: crypto.randomUUID(),
          language: currentLanguage(),
          input,
        }),
      });
      const data = await response.json().catch(() => null);
      if (active.current !== controller) return null;
      if (!response.ok || (!data?.markdown && !Array.isArray(data?.questions))) {
        warn(t(data?.error || "Генерирането не успя. Опитай отново."));
        return null;
      }
      return data;
    } catch {
      if (active.current === controller) warn(t("Неуспешна връзка с Labs."));
      return null;
    } finally {
      if (active.current === controller) {
        active.current = null;
        wait(false);
        reload((n) => n + 1);
      }
    }
  }
  const usage = info?.usage;
  const ai = enabled && ready;
  const controls = ready ? (
    <div className="ex-stack lesson-ai">
      <div className="ex-switch" role="group" aria-label={t("Обработка")}>
        <button
          type="button"
          disabled={busy}
          aria-pressed={!ai}
          onClick={() => {
            enable(false);
            warn("");
          }}
        >
          {t("Локално")}
        </button>
        <button type="button" disabled={busy} aria-pressed={ai} onClick={() => enable(true)}>
          <Sparkles size={14} />
          AI
        </button>
      </div>
      {ai && (
        <small>
          {rates[info.model]?.label} ·{" "}
          {usage && t("Остават") + " " + money(Math.max(0, LIMIT - usage.held - usage.spent))}
          <br />
          {t("При генериране избраният текст се изпраща на OpenAI.")}
        </small>
      )}
    </div>
  ) : info?.access === "no-key" ? (
    <small>{t("Локален режим. Липсва OpenAI ключ за тази среда.")}</small>
  ) : null;
  const status = busy ? (
    <div className="ex-between ex-hint" role="status">
      <span>{t("Генериране…")}</span>
      <button type="button" className="s-link" onClick={cancel}>
        {t("Отказ")}
      </button>
    </div>
  ) : error ? (
    <div className="s-error" role="alert">
      {error}
    </div>
  ) : null;
  return { ai, controls, status, busy, run, cancel };
}
