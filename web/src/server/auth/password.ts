import { cookies } from "next/headers";
import { registrationPasswordLength } from "@/shared/registration";
import { requestOrigin } from "../request-origin";
import { authClient } from "./session";

export const recoveryCookie = "summit-recovery";

function redirect(state: string) {
  return new Response(null, {
    status: 303,
    headers: {
      Location: "/?recovery=" + state,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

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
  const auth = await authClient();
  if (!auth) return redirect("unavailable");

  if (fields.get("action") === "request") {
    const email = fields.get("email")?.trim();
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email)) return redirect("invalid");
    const { error } = await auth.auth.resetPasswordForEmail(email, {
      redirectTo: new URL("/auth/confirm", origin).toString(),
    });
    (await cookies()).set(recoveryCookie, "pending", {
      httpOnly: true,
      secure: origin.startsWith("https:"),
      sameSite: "lax",
      path: "/",
      maxAge: 3600,
    });
    if (error?.status === 429) return redirect("rate-limit");
    // Use the same response for unknown addresses and registered accounts.
    if (error && (!error.status || error.status >= 500)) return redirect("unavailable");
    return redirect("sent");
  }
  if (fields.get("action") !== "update") return new Response(null, { status: 400 });

  const jar = await cookies();
  const marker = jar.get(recoveryCookie)?.value;
  if (!marker) return redirect("expired");
  const {
    data: { user },
    error,
  } = await auth.auth.getUser();
  if (error || !user || marker !== user.id) return redirect("expired");

  const password = fields.get("password");
  if (!password || password.length < registrationPasswordLength || password.length > 256)
    return redirect("weak");
  if (password !== fields.get("confirmPassword")) return redirect("mismatch");
  const result = await auth.auth.updateUser({ password });
  if (result.error) {
    if (result.error.code === "same_password") return redirect("same");
    if (result.error.code === "weak_password") return redirect("weak");
    return redirect("retry");
  }
  jar.delete(recoveryCookie);
  await auth.auth.signOut({ scope: "local" });
  return redirect("changed");
}
