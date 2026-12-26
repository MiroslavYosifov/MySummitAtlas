"use client";
import { translate, languageNames, languages, type Language } from "@/i18n";
import { workspaceReturnTo } from "@/domain/routes";

import { useEffect, useState } from "react";

export function WorkspaceSignIn({ status }: { status?: string }) {
  const [returnTo, setReturnTo] = useState("/");
  const [language, setLanguage] = useState<Language>("bg");
  useEffect(() => {
    try {
      const known = localStorage.getItem("summit-language");
      if (languages.includes(known as Language)) setLanguage(known as Language);
    } catch {}
  }, []);
  const uiText = (message: string) => translate(message, language);
  useEffect(() => {
    function sync() {
      setReturnTo(workspaceReturnTo("/" + window.location.hash));
    }
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return (
    <div lang={language}>
      <p>{uiText("Влез, за да отвориш своите табла, проекти и учебни теми.")}</p>
      <label style={{display:"block", marginBottom: 16}}>
        <span>{uiText("Език")}</span>{" "}
        <select value={language} onChange={(e) => {
          const next = e.target.value as Language;
          setLanguage(next);
          try { localStorage.setItem("summit-language", next); } catch {}
        }}>
          {languages.map(l => <option key={l} value={l}>{languageNames[l]}</option>)}
        </select>
      </label>
      <form className="s-fields sign-in-fields" method="post" action="/auth/sign-in">
        <input type="hidden" name="returnTo" value={returnTo} />
        <label>{uiText("Имейл")}<input name="email" type="email" autoComplete="username" maxLength={254} required /></label>
        <label>{uiText("Парола")}<input name="password" type="password" autoComplete="current-password" maxLength={256} required /></label>
        {status === "invalid" && <p role="alert">{uiText("Провери имейла и паролата си.")}</p>}
        {status === "unavailable" && <p role="alert">{uiText("Входът временно не е достъпен.")}</p>}
        <button className="s-btn accent" type="submit">{uiText("Вход")}</button>
      </form>
    </div>
  );
}
