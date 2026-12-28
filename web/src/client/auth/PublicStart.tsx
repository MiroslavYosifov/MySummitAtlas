"use client";

import { ArrowDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { translate, type Language } from "../i18n";
import { Wordmark } from "../ui/Wordmark";
import { AtlasTerrain } from "../workspace/AtlasTerrain";
import { LanguageSelect, useVisitorLanguage } from "./LanguageSelect";

const signIn = "/?signIn=form";
const signUp = "/?registration=form";

/** What a visitor sees before signing in: the idea in a sentence and a lab to try. */
export function PublicStart({ demo, initial }: { demo: string; initial: Language }) {
  const [language, change] = useVisitorLanguage(initial);
  const [height, setHeight] = useState<number>();
  const lab = useRef<HTMLElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const t = (text: string) => translate(text, language);
  useEffect(() => {
    // Links into the workspace still need an account, so keep their destination.
    function follow() {
      if (window.location.hash.length > 1) window.location.replace(signIn + window.location.hash);
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  useEffect(() => {
    // The lab runs in a sandbox and reports how tall it is, so the page has a single scrollbar.
    function resize(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow) return;
      const value = Number(event.data?.labHeight);
      if (value > 0) setHeight(Math.min(4000, Math.ceil(value)));
    }
    window.addEventListener("message", resize);
    frame.current?.contentWindow?.postMessage("measure", "*");
    return () => window.removeEventListener("message", resize);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return (
    <main className="summit public-start" lang={language}>
      <header>
        <span className="public-brand">
          <img src="/favicon.svg" width="34" height="34" alt="" />
          <Wordmark />
        </span>
        <LanguageSelect language={language} change={change} />
        <a className="s-btn" href={signIn}>
          {t("Вход")}
        </a>
      </header>
      <section className="public-intro">
        <AtlasTerrain />
        <h1>{t("Превърни любопитството си в карта")}</h1>
        <p>
          {t(
            "MySummitAtlas събира учебните ти пътеки, интерактивните лабове и бележките на едно място и ти показва докъде си стигнал.",
          )}
        </p>
        <div className="public-actions">
          <a className="s-btn accent" href={signUp}>
            {t("Създай свой атлас")}
          </a>
          <button
            type="button"
            className="s-btn"
            onClick={() =>
              lab.current?.scrollIntoView({
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
              })
            }
          >
            {t("Първо разгледай октопода")}
            <ArrowDown size={16} aria-hidden="true" />
          </button>
        </div>
      </section>
      <section className="public-lab" ref={lab}>
        <h2>{t("Пробвай истински лаб")}</h2>
        <p>{t("Докосни частите на октопода и виж как работят заедно. Не ти трябва профил.")}</p>
        <iframe
          ref={frame}
          title={t("Интерактивен лаб за октопода")}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          allow="camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'"
          srcDoc={demo}
          style={height ? { height } : undefined}
        />
      </section>
      <section className="public-next">
        <h2>{t("Това е първата стъпка от една пътека")}</h2>
        <p>
          {t("В своя атлас я довършваш с бележки и упражнения, после създаваш пътеки и лабове по твоите теми.")}
        </p>
        <a className="s-btn accent" href={signUp}>
          {t("Създай свой атлас")}
        </a>
      </section>
    </main>
  );
}
