"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Link2Off, Share2, Globe2, RefreshCw } from "lucide-react";
import { Dialog } from "../ui/Dialog";
import { ButtonIcon } from "../ui/ButtonIcon";
import { t } from "../i18n";
import { shareRoute } from "@/shared/sharing";

type Props = { target: string; name: string };
export function ShareButton(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ButtonIcon label={t("Сподели") + " · " + props.name} click={() => setOpen(true)}>
        <Share2 size={17} />
      </ButtonIcon>
      {open && <ShareDialog key={props.target} {...props} close={() => setOpen(false)} />}
    </>
  );
}
function ShareDialog({ target, name, close }: Props & { close: () => void }) {
  const [token, setToken] = useState<string | null | undefined>();
  const [busy, wait] = useState(true),
    [error, warn] = useState(""),
    [message, notify] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const link = token ? location.origin + shareRoute + token : "";
  async function update(op: "publish" | "revoke") {
    wait(true);
    warn("");
    notify("");
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op,
          target,
          ...(op === "publish" ? { previous: token } : op === "revoke" ? { token } : {}),
        }),
      });
      if (!res.ok) {
        warn(
          t(
            res.status === 413
              ? "Съдържанието е твърде голямо за един линк."
              : res.status === 409
                ? "Линкът е променен. Отвори отново прозореца."
                : "Споделянето е недостъпно. Опитай отново.",
          ),
        );
        return;
      }
      const data = await res.json();
      setToken(data.token);
      notify(
        t(op === "revoke" ? "Споделянето е спряно." : token ? "Копието е обновено." : "Линкът е готов."),
      );
    } catch {
      warn(t("Споделянето е недостъпно. Опитай отново."));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({ op: "status", target }),
    })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!controller.signal.aborted) setToken(data.token);
      })
      .catch(() => {
        if (!controller.signal.aborted) warn(t("Споделянето е недостъпно. Опитай отново."));
      })
      .finally(() => {
        if (!controller.signal.aborted) wait(false);
      });
    return () => controller.abort();
  }, [target]);
  return (
    <Dialog title={t("Публичен линк")} close={close} icon={Globe2}>
      <div className="share-controls">
        <strong>{name}</strong>
        <p>
          {t(
            "Всеки с линка може да отвори копието без регистрация. Споделят се само запазените промени. Обновявай копието ръчно.",
          )}
        </p>
        <p>
          {t(
            target.startsWith("project-")
              ? "Включва описанието, задачите, списъците за проверка, етапите и сроковете. Личните бележки и свързаните записи остават скрити."
              : "Включва теорията, упражненията с отговори и активния код на всяко платно. Чатовете, историята и резултатите остават скрити.",
          )}
        </p>
        {token && (
          <>
            <input
              ref={field}
              aria-label={t("Публичен линк")}
              className="u-input"
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
            />
            <div className="share-row">
              <button
                className="s-btn accent"
                type="button"
                disabled={busy}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    notify(t("Копирано"));
                  } catch {
                    field.current?.select();
                    notify(t("Копирай с Ctrl+C"));
                  }
                }}
              >
                {message === t("Копирано") ? <Check size={16} /> : <Copy size={16} />}
                {t("Копирай")}
              </button>
              <a className="s-btn" href={link} target="_blank" rel="noreferrer">
                <ExternalLink size={16} />
                {t("Преглед")}
              </a>
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <small role="status">{busy ? t("Зареждане…") : message}</small>
      </div>
      <div className="s-modal-actions share-row">
        {token && (
          <button
            type="button"
            className="s-link s-delete"
            disabled={busy}
            onClick={() => {
              if (window.confirm(t("Да спра ли достъпа през този линк?"))) void update("revoke");
            }}
          >
            <Link2Off size={16} />
            {t("Спри споделянето")}
          </button>
        )}
        {token !== undefined && (
          <button
            type="button"
            className="s-btn accent"
            disabled={busy}
            onClick={() => void update("publish")}
          >
            {token ? <RefreshCw size={15} /> : <Share2 size={16} />}
            {t(token ? "Обнови копието" : "Създай линк")}
          </button>
        )}
      </div>
    </Dialog>
  );
}
