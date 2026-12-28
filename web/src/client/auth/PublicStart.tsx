"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { translate, type Language } from "../i18n";
import { Contours } from "../ui/Contours";
import { Wordmark } from "../ui/Wordmark";
import { AtlasTerrain } from "../workspace/AtlasTerrain";
import { LanguageSelect, useVisitorLanguage } from "./LanguageSelect";
import { Showcase } from "./Showcase";
import { WorkspaceSignIn, authMode, type AuthMode, type AuthStatus } from "./WorkspaceSignIn";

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

// Coloured hills are the learning paths of the preview. The gray ones fill the map around them.
const hills = [
  { tone: "teal", variant: 1, levels: 4, done: 4 },
  { tone: "violet", variant: 0, levels: 4, done: 4 },
  { tone: "orange", variant: 2, levels: 6, done: 6 },
  { tone: "slate", variant: 3, levels: 5, done: 0 },
  { tone: "slate", variant: 0, levels: 4, done: 0 },
  { tone: "slate", variant: 2, levels: 5, done: 0 },
];

/** What a visitor sees before signing in: the idea, four steps to try and the way in. */
export function PublicStart({ initial, ...result }: AuthStatus & { initial: Language }) {
  const [language, change] = useVisitorLanguage(initial);
  const [mode, choose] = useState<AuthMode>(() => authMode(result));
  const [open, setOpen] = useState(!!(result.status || result.registration || result.recovery));
  const sheet = usePhone();
  const covered = sheet && open;
  const account = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const t = (text: string) => translate(text, language);
  function start(target: AuthMode, button: HTMLElement) {
    opener.current = button;
    choose(target);
    setOpen(true);
  }
  function close() {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  }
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
  const title = t(mode === "up" ? "Създай свой атлас" : mode === "in" ? "Вход" : "Нова парола");
  return (
    <main className="summit public-start" lang={language}>
      <div className="public-map" aria-hidden="true">
        <AtlasTerrain />
        {hills.map(({ tone, variant, levels, done }, i) => (
          <span key={i} className={"atlas-peak " + tone}>
            <Contours variant={variant} total={levels} done={done} />
          </span>
        ))}
      </div>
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
        <Showcase language={language} inert={covered} />
        <div className="public-bar" inert={covered}>
          <button
            type="button"
            className="s-btn accent"
            onClick={(event) => start("up", event.currentTarget)}
          >
            {t("Създай свой атлас")}
          </button>
          <button type="button" className="s-btn" onClick={(event) => start("in", event.currentTarget)}>
            {t("Вход")}
          </button>
        </div>
      </div>
      {open && <div className="public-veil" onClick={close} />}
    </main>
  );
}
