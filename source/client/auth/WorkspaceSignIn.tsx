"use client";
import { translate, languageNames, languages, type Language } from "../i18n";
import { workspaceReturnTo } from "@/shared/routes";
import { registrationPasswordLength } from "@/shared/registration";

import { readPreference, useBrowser } from "../useBrowser";
import { useEffect, useState } from "react";

const registrationErrors: Record<string, string> = {
  invalid: "Въведи валиден имейл и парола с поне 8 символа.",
  mismatch: "Паролите не съвпадат.",
  "email-unavailable": "В момента не можем да изпратим потвърждение до този имейл.",
  "rate-limit": "Твърде много опити. Опитай отново по-късно.",
  unavailable: "Регистрацията временно не е достъпна.",
};

export function WorkspaceSignIn({ status, registration }: { status?: string; registration?: string }) {
  const registrationError = registration && Object.hasOwn(registrationErrors, registration)
    ? registrationErrors[registration]
    : undefined;
  const registering = registration === "form" || !!registrationError;
  const [returnTo, setReturnTo] = useState("/");
  const [choice, setLanguage] = useState<Language>();
  const stored = useBrowser() ? readPreference("summit-language") : null;
  const language = choice ?? languages.find((item) => item === stored) ?? "bg";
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
      <p>{uiText(registering ? "Създай акаунт с имейл и парола." : "Влез, за да отвориш своите табла, проекти и учебни теми.")}</p>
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
      {registration === "check-email" && <p role="status">{uiText("Провери имейла си за връзка за потвърждение и я отвори в този браузър. Ако вече имаш акаунт, влез.")}</p>}
      {registration === "confirm-failed" && <p role="alert">{uiText("Ако вече потвърди имейла си, влез с паролата си. Иначе опитай да се регистрираш отново.")}</p>}
      <form className="s-fields sign-in-fields" method="post" action={registering ? "/auth/sign-up" : "/auth/sign-in"}>
        <input type="hidden" name="returnTo" value={returnTo} />
        <label>{uiText("Имейл")}<input name="email" type="email" autoComplete="username" maxLength={254} required /></label>
        <label>
          {uiText("Парола")}
          <input name="password" type="password" autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? registrationPasswordLength : undefined} maxLength={256} required />
        </label>
        {registering && <label>{uiText("Повтори паролата")}<input name="confirmPassword" type="password" autoComplete="new-password" minLength={registrationPasswordLength} maxLength={256} required /></label>}
        {registrationError && <p role="alert">{uiText(registrationError)}</p>}
        {!registering && status === "invalid" && <p role="alert">{uiText("Провери имейла и паролата си.")}</p>}
        {!registering && status === "unavailable" && <p role="alert">{uiText("Входът временно не е достъпен.")}</p>}
        <button className="s-btn accent" type="submit">{uiText(registering ? "Регистрация" : "Вход")}</button>
        <a className="s-link" href={(registering ? "/" : "/?registration=form") + returnTo.slice(1)}>
          {uiText(registering ? "Върни се към входа" : "Създай акаунт")}
        </a>
      </form>
    </div>
  );
}
