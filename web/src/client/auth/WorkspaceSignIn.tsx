"use client";
import { translate, type Language } from "../i18n";
import { workspaceReturnTo } from "@/shared/routes";
import { registrationPasswordLength } from "@/shared/registration";

import { CircleAlert, Eye, EyeOff } from "lucide-react";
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

export type AuthStatus = { status?: string; registration?: string; recovery?: string; reset?: boolean };
export type AuthMode = "in" | "up" | "recover";

export function authMode({ registration, recovery }: AuthStatus): AuthMode {
  if (recovery && recovery !== "changed") return "recover";
  return registration && (registration === "form" || Object.hasOwn(registrationErrors, registration))
    ? "up"
    : "in";
}

/** The sign-in, registration and password forms of the public page. */
export function WorkspaceSignIn({
  language = "bg",
  mode,
  choose,
  ...result
}: AuthStatus & { language?: Language; mode?: AuthMode; choose?: (mode: AuthMode) => void }) {
  const { status, registration, recovery, reset = false } = result;
  const view = mode ?? authMode(result);
  const recovering = view === "recover";
  const registering = view === "up";
  const updating = !!recovery && ["update", "mismatch", "weak", "same", "retry"].includes(recovery);
  const changing = updating && reset;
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
  const newPassword = registering || changing;
  const [failure, setFailure] = useState(status);
  const [mismatch, setMismatch] = useState(false);
  const [pending, setPending] = useState(false);
  const [returnTo, setReturnTo] = useState("/");
  const [shown, show] = useState(false);
  const uiText = (message: string) => translate(message, language);
  const error =
    (recovering
      ? recoveryError
      : registering
        ? mismatch
          ? registrationErrors.mismatch
          : registrationError
        : "") ||
    (!failure && !registering && registration === "confirm-failed"
      ? "Ако вече потвърди имейла си, влез с паролата си. Иначе опитай да се регистрираш отново."
      : !registering && failure === "invalid"
        ? "Провери имейла и паролата си."
        : !registering && failure === "unavailable"
          ? "Входът временно не е достъпен."
          : "");
  // Catch a typo before the page reloads, so the email stays filled in.
  function register(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (fields.get("password") === fields.get("confirmPassword")) return;
    event.preventDefault();
    setMismatch(true);
    form.querySelector<HTMLInputElement>('input[name="confirmPassword"]')!.focus();
  }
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
  const tab = (target: AuthMode, href: string, text: string) => (
    <a
      href={href + returnTo.slice(1)}
      aria-current={view === target || undefined}
      onClick={(event) => {
        if (!choose || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        choose(target);
      }}
    >
      {uiText(text)}
    </a>
  );
  return (
    <div className="auth-forms">
      {recovering ? (
        <p>
          {uiText(
            changing ? "Избери нова парола." : "Въведи имейла си, за да получиш връзка за нова парола.",
          )}
        </p>
      ) : (
        <nav className="auth-tabs" aria-label={uiText("Вход или регистрация")}>
          {tab("in", "/?signIn=form", "Вход")}
          {tab("up", "/?registration=form", "Регистрация")}
        </nav>
      )}
      {recovering && recovery === "sent" && (
        <p role="status">
          {uiText("Ако има акаунт с този имейл, ще получиш връзка. Отвори я в същия браузър.")}
        </p>
      )}
      {!failure && !registering && recovery === "changed" && (
        <p role="status">{uiText("Паролата е променена. Влез с новата парола.")}</p>
      )}
      {!failure && !registering && !recovering && registration === "check-email" && (
        <p role="status">
          {uiText(
            "Провери имейла си за връзка за потвърждение и я отвори в този браузър. Ако вече имаш акаунт, влез.",
          )}
        </p>
      )}
      <form
        className="s-fields sign-in-fields"
        onSubmit={registering ? register : recovering ? undefined : signIn}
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
            <span className="auth-password">
              <input
                readOnly={pending}
                aria-label={uiText(changing ? "Нова парола" : "Парола")}
                aria-describedby={newPassword ? "password-help" : undefined}
                name="password"
                type={registering && shown ? "text" : "password"}
                autoComplete={newPassword ? "new-password" : "current-password"}
                minLength={newPassword ? registrationPasswordLength : undefined}
                maxLength={256}
                required
              />
              {registering && (
                <button
                  type="button"
                  aria-label={uiText(shown ? "Скрий паролата" : "Покажи паролата")}
                  aria-pressed={shown}
                  onClick={() => show(!shown)}
                >
                  {shown ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              )}
            </span>
          </label>
        )}
        {newPassword && (
          <small id="password-help">
            {uiText(
              changing
                ? "Използвай между {min} и 256 символа. Паролите трябва да съвпадат."
                : "Поне {min} символа.",
            ).replace("{min}", String(registrationPasswordLength))}
          </small>
        )}
        {newPassword && (
          <label>
            {uiText("Повтори паролата")}
            <input
              name="confirmPassword"
              type={registering && shown ? "text" : "password"}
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
                  ? "Регистрирай се"
                  : "Влез",
          )}
        </button>
        {registering ? (
          <p className="auth-note">{uiText("Започваш с празна карта и първия си връх.")}</p>
        ) : (
          <a
            className="s-link"
            href={recovering ? "/?signIn=form" + returnTo.slice(1) : "/?recovery=request"}
          >
            {uiText(changing ? "Отказ" : recovering ? "Върни се към входа" : "Забравена парола")}
          </a>
        )}
      </form>
    </div>
  );
}
