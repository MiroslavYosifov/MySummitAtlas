"use client";
import { translate, languageNames, languages, type Language } from "../i18n";
import { workspaceReturnTo } from "@/shared/routes";
import { registrationPasswordLength } from "@/shared/registration";

import { readPreference, useBrowser } from "../useBrowser";
import { CircleAlert, Globe2, ChevronDown } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

const registrationErrors: Record<string, string> = {
  invalid: "Въведи валиден имейл и парола с поне 8 символа.",
  mismatch: "Паролите не съвпадат.",
  "email-unavailable": "В момента не можем да изпратим потвърждение до този имейл.",
  "rate-limit": "Твърде много опити. Опитай отново по-късно.",
  unavailable: "Регистрацията временно не е достъпна.",
};

export function WorkspaceSignIn({
  status,
  registration,
}: {
  status?: string;
  registration?: string;
}) {
  const registrationError =
    registration && Object.hasOwn(registrationErrors, registration)
      ? registrationErrors[registration]
      : undefined;
  const registering = registration === "form" || !!registrationError;
  const [failure, setFailure] = useState(status);
  const [pending, setPending] = useState(false);
  const [returnTo, setReturnTo] = useState("/");
  const [choice, setLanguage] = useState<Language>();
  const stored = useBrowser() ? readPreference("summit-language") : null;
  const language = choice ?? languages.find((item) => item === stored) ?? "bg";
  const uiText = (message: string) => translate(message, language);
  const error =
    registrationError ||
    (!failure && registration === "confirm-failed"
      ? "Ако вече потвърди имейла си, влез с паролата си. Иначе опитай да се регистрираш отново."
      : !registering && failure === "invalid"
        ? "Провери имейла и паролата си."
        : !registering && failure === "unavailable"
          ? "Входът временно не е достъпен."
          : "");
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const password = form.querySelector<HTMLInputElement>('input[name="password"]')!;
    const fields = new URLSearchParams();
    new FormData(form).forEach((value, key) => fields.set(key, String(value)));
    setPending(true);
    setFailure(undefined);
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: fields,
      });
      const result = response.ok ? await response.json() : null;
      if (result?.error === null) {
        if (window.location.search) window.location.replace(returnTo);
        else window.location.reload();
        return;
      }
      setFailure(result?.error === "invalid" ? "invalid" : "unavailable");
    } catch {
      setFailure("unavailable");
    }
    password.value = "";
    setPending(false);
    password.focus();
  }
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
      <p>
        {uiText(
          registering
            ? "Създай акаунт с имейл и парола."
            : "Влез, за да отвориш своите табла, проекти и учебни теми.",
        )}
      </p>
      <label className="s-language" title={uiText("Език")}>
        <Globe2 size={15} aria-hidden="true" />
        <span aria-hidden="true">{language.toUpperCase()}</span>
        <ChevronDown size={13} aria-hidden="true" />
        <select
          aria-label={uiText("Език")}
          value={language}
          onChange={(e) => {
            const next = e.target.value as Language;
            setLanguage(next);
            try {
              localStorage.setItem("summit-language", next);
            } catch {}
          }}
        >
          {languages.map((l) => (
            <option key={l} value={l}>
              {languageNames[l]}
            </option>
          ))}
        </select>
      </label>
      {!failure && registration === "check-email" && (
        <p role="status">
          {uiText(
            "Провери имейла си за връзка за потвърждение и я отвори в този браузър. Ако вече имаш акаунт, влез.",
          )}
        </p>
      )}
      <form
        className="s-fields sign-in-fields"
        onSubmit={registering ? undefined : signIn}
        method="post"
        action={registering ? "/auth/sign-up" : "/auth/sign-in"}
      >
        <input type="hidden" name="returnTo" value={returnTo} />
        {registering && <input type="hidden" name="language" value={language} />}
        <label>
          {uiText("Имейл")}
          <input
            readOnly={pending}
            name="email"
            type="email"
            autoComplete="username"
            maxLength={254}
            required
          />
        </label>
        <label>
          {uiText("Парола")}
          <input
            readOnly={pending}
            aria-describedby={registering ? "password-help" : undefined}
            name="password"
            type="password"
            autoComplete={registering ? "new-password" : "current-password"}
            minLength={registering ? registrationPasswordLength : undefined}
            maxLength={256}
            required
          />
        </label>
        {registering && (
          <small id="password-help">
            {uiText("Използвай между {min} и 256 символа. Паролите трябва да съвпадат.").replace(
              "{min}",
              String(registrationPasswordLength),
            )}
          </small>
        )}
        {registering && (
          <label>
            {uiText("Повтори паролата")}
            <input
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={registrationPasswordLength}
              maxLength={256}
              required
            />
          </label>
        )}
        {error && (
          <p role="alert">
            <CircleAlert size={17} aria-hidden="true" />
            {uiText(error)}
          </p>
        )}
        <button disabled={pending} className="s-btn accent" type="submit">
          {uiText(registering ? "Регистрация" : "Вход")}
        </button>
        <a
          className="s-link"
          href={(registering ? "/" : "/?registration=form") + returnTo.slice(1)}
        >
          {uiText(registering ? "Върни се към входа" : "Създай акаунт")}
        </a>
      </form>
    </div>
  );
}
