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

const recoveryErrors: Record<string, string> = {
  invalid: "Въведи валиден имейл.",
  unavailable: "Възстановяването временно не е достъпно.",
  "rate-limit": registrationErrors["rate-limit"],
  expired: "Връзката е невалидна или е изтекла. Поискай нова и я отвори в същия браузър.",
  mismatch: registrationErrors.mismatch,
  weak: "Избери по-силна парола с поне 8 символа.",
  same: "Новата парола трябва да се различава от старата.",
  retry: "Паролата не беше променена. Опитай отново.",
};

export function WorkspaceSignIn({
  status,
  registration,
  recovery,
  reset = false,
}: {
  status?: string;
  registration?: string;
  recovery?: string;
  reset?: boolean;
}) {
  const updating = !!recovery && ["update", "mismatch", "weak", "same", "retry"].includes(recovery);
  const changing = updating && reset;
  const recovering = !!recovery && recovery !== "changed";
  const recoveryError =
    updating && !reset
      ? recoveryErrors.expired
      : recovery && Object.hasOwn(recoveryErrors, recovery)
        ? recoveryErrors[recovery]
        : "";
  const registrationError =
    registration && Object.hasOwn(registrationErrors, registration)
      ? registrationErrors[registration]
      : undefined;
  const registering = !recovering && (registration === "form" || !!registrationError);
  const newPassword = registering || changing;
  const [failure, setFailure] = useState(status);
  const [pending, setPending] = useState(false);
  const [returnTo, setReturnTo] = useState("/");
  const [choice, setLanguage] = useState<Language>();
  const stored = useBrowser() ? readPreference("summit-language") : null;
  const language = choice ?? languages.find((item) => item === stored) ?? "bg";
  const uiText = (message: string) => translate(message, language);
  const error =
    (recovering ? recoveryError : registrationError) ||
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
          changing
            ? "Избери нова парола."
            : recovering
              ? "Въведи имейла си, за да получиш връзка за нова парола."
              : registering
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
      {recovery === "sent" && (
        <p role="status">
          {uiText("Ако има акаунт с този имейл, ще получиш връзка. Отвори я в същия браузър.")}
        </p>
      )}
      {!failure && recovery === "changed" && (
        <p role="status">{uiText("Паролата е променена. Влез с новата парола.")}</p>
      )}
      {!failure && !recovering && registration === "check-email" && (
        <p role="status">
          {uiText(
            "Провери имейла си за връзка за потвърждение и я отвори в този браузър. Ако вече имаш акаунт, влез.",
          )}
        </p>
      )}
      <form
        className="s-fields sign-in-fields"
        onSubmit={registering || recovering ? undefined : signIn}
        method="post"
        action={recovering ? "/auth/password" : registering ? "/auth/sign-up" : "/auth/sign-in"}
      >
        <input type="hidden" name="returnTo" value={returnTo} />
        {registering && <input type="hidden" name="language" value={language} />}
        {recovering && <input type="hidden" name="action" value={changing ? "update" : "request"} />}
        {!changing && (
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
        )}
        {(!recovering || changing) && (
          <label>
            {uiText(changing ? "Нова парола" : "Парола")}
            <input
              readOnly={pending}
              aria-describedby={newPassword ? "password-help" : undefined}
              name="password"
              type="password"
              autoComplete={newPassword ? "new-password" : "current-password"}
              minLength={newPassword ? registrationPasswordLength : undefined}
              maxLength={256}
              required
            />
          </label>
        )}
        {!registering && !recovering && (
          <a className="s-link forgot-link" href="?recovery=request">
            {uiText("Забравена парола?")}
          </a>
        )}
        {newPassword && (
          <small id="password-help">
            {uiText("Използвай между {min} и 256 символа. Паролите трябва да съвпадат.").replace(
              "{min}",
              String(registrationPasswordLength),
            )}
          </small>
        )}
        {newPassword && (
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
          {uiText(
            changing
              ? "Запази паролата"
              : recovering
                ? "Изпрати връзка"
                : registering
                  ? "Регистрация"
                  : "Вход",
          )}
        </button>
        <a
          className="s-link"
          href={(registering || recovering ? "/" : "/?registration=form") + returnTo.slice(1)}
        >
          {uiText(changing ? "Отказ" : registering || recovering ? "Върни се към входа" : "Създай акаунт")}
        </a>
      </form>
    </div>
  );
}
