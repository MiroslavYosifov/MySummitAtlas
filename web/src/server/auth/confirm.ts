import { authClient } from "./session";
import { cookies } from "next/headers";
import { recoveryCookie } from "./password";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  const auth = code && code.length <= 2048 ? await authClient() : null;
  const result = auth && code ? await auth.auth.exchangeCodeForSession(code) : null;
  const jar = await cookies();
  const data = result?.data;
  let destination =
    jar.get(recoveryCookie)?.value === "pending" ? "/?recovery=expired" : "/?registration=confirm-failed";
  if (data?.user && !result?.error) {
    // Supabase returns the PKCE flow type with the exchanged session.
    if ("redirectType" in data && data.redirectType === "recovery") {
      jar.set(recoveryCookie, data.user.id, {
        httpOnly: true,
        secure: new URL(request.url).protocol === "https:",
        sameSite: "lax",
        path: "/",
        maxAge: 900,
      });
      destination = "/?recovery=update";
    } else {
      jar.delete(recoveryCookie);
      destination = "/";
    }
  }

  return new Response(null, {
    status: 303,
    headers: {
      Location: destination,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
