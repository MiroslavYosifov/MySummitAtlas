import { authClient } from "./session";
import { cookies } from "next/headers";
import { recoveryCookie } from "./password";
import { requestOrigin } from "../request-origin";
import { workspaceReturnTo } from "@/shared/routes";
import { registrationLanguage, registrationPasswordLength, tutorialStart } from "@/shared/registration";

export async function POST(request: Request) {
  const origin = requestOrigin(request);
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded"
  ) {
    return new Response(null, { status: 403 });
  }

  const body = await request.text();
  if (body.length > 8192) return new Response(null, { status: 413 });
  const fields = new URLSearchParams(body);
  const destination = new URL(workspaceReturnTo(fields.get("returnTo")), origin);
  const redirect = (status: string) => {
    destination.searchParams.set("registration", status);
    return new Response(null, {
      status: 303,
      headers: { Location: destination.pathname + destination.search + destination.hash, "Cache-Control": "private, no-store" },
    });
  };

  const email = fields.get("email")?.trim();
  const password = fields.get("password");
  if (!email || email.length > 254 || !password || password.length < registrationPasswordLength || password.length > 256) {
    return redirect("invalid");
  }
  if (password !== fields.get("confirmPassword")) return redirect("mismatch");

  const auth = await authClient();
  if (!auth) return redirect("unavailable");
  (await cookies()).delete(recoveryCookie);
  const { error } = await auth.auth.signUp({
    email,
    password,
    options: {
      data: { summitStart: tutorialStart, summitLanguage: registrationLanguage(fields.get("language")) },
      emailRedirectTo: new URL("/auth/confirm", origin).toString(),
    },
  });

  switch (error?.code) {
    case undefined:
      return redirect(error ? "unavailable" : "check-email");
    case "user_already_exists":
    case "email_exists":
      return redirect("check-email");
    case "email_address_invalid":
    case "validation_failed":
    case "weak_password":
      return redirect("invalid");
    case "email_address_not_authorized":
      return redirect("email-unavailable");
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return redirect("rate-limit");
    default:
      return redirect("unavailable");
  }
}
