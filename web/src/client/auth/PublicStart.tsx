"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { translate, type Language } from "../i18n";
import { Wordmark } from "../ui/Wordmark";
import { LanguageSelect, useVisitorLanguage } from "./LanguageSelect";
import { SiteFilm } from "../film/SiteFilm";
import { WorkspaceSignIn, authMode, type AuthMode, type AuthStatus } from "./WorkspaceSignIn";
import { waterMap } from "./waterMap";

// The same width as in public.css, where the form becomes a sheet at the bottom.
const phone = "(max-width: 899px)";
function usePhone() {
  return useSyncExternalStore(
    (change) => {
      const query = window.matchMedia(phone);
      query.addEventListener("change", change);
      return () => query.removeEventListener("change", change);
    },
    () => window.matchMedia(phone).matches,
    () => false,
  );
}

/** What a visitor sees before signing in: the idea, a recording of the app and the way in. */
export function PublicStart({ initial, ...result }: AuthStatus & { initial: Language }) {
  const [language, change] = useVisitorLanguage(initial);
  const [mode, choose] = useState<AuthMode>(() => authMode(result));
  const [open, setOpen] = useState(!!(result.status || result.registration || result.recovery));
  const sheet = usePhone();
  const covered = sheet && open;
  const account = useRef<HTMLElement>(null);
  const map = useRef<HTMLCanvasElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const t = (text: string) => translate(text, language);
  function start(target: AuthMode, button: HTMLElement) {
    opener.current = button;
    choose(target);
    setOpen(true);
    // Next to the video the form is already open, so only point to it.
    if (!sheet) requestAnimationFrame(() => account.current?.querySelector<HTMLElement>("input:not([type=hidden])")?.focus());
  }
  function close() {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  }
  useEffect(() => waterMap(map.current!), []);
  useEffect(() => {
    // A link into the workspace needs an account, so show the form. It keeps the destination.
    function follow() {
      if (window.location.hash.length > 1) setOpen(true);
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  useEffect(() => {
    if (!covered) return;
    account.current?.focus({ preventScroll: true });
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, [covered]);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const title = t(mode === "up" ? "Регистрация" : mode === "in" ? "Вход" : "Нова парола");
  return (
    <main className="summit public-start" lang={language}>
      <canvas ref={map} className="public-map" aria-hidden="true" />
      <div className="public-page">
        <div className="public-card">
          <header inert={covered}>
            <img src="/favicon.svg" width="34" height="34" alt="" />
            <Wordmark />
            <LanguageSelect language={language} change={change} />
          </header>
          <h1 inert={covered}>{t("Превърни любопитството си в карта")}</h1>
          <section
            ref={account}
            className="public-account"
            data-open={open}
            tabIndex={-1}
            aria-label={title}
            {...(covered ? { role: "dialog", "aria-modal": true } : {})}
            onKeyDown={(event) => {
              if (event.key === "Escape" && covered) close();
            }}
          >
            <div className="public-sheet-head">
              <h2>{title}</h2>
              <button type="button" className="s-ib" aria-label={t("Затвори")} onClick={close}>
                <X size={22} />
              </button>
            </div>
            <WorkspaceSignIn {...result} language={language} mode={mode} choose={choose} />
          </section>
        </div>
        <div className="public-window">
          <SiteFilm
            language={language}
            inert={covered}
            next={{ label: t("Създай акаунт"), run: (button) => start("up", button) }}
          />
        </div>
        <div className="public-bar" inert={covered}>
          <button type="button" className="s-btn" onClick={(event) => start("in", event.currentTarget)}>
            {t("Вход")}
          </button>
          <button
            type="button"
            className="s-btn accent"
            onClick={(event) => start("up", event.currentTarget)}
          >
            {t("Регистрация")}
          </button>
        </div>
      </div>
      {open && <div className="public-veil" onClick={close} />}
    </main>
  );
}
