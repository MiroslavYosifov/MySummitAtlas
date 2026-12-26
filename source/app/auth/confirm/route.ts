import { authClient } from "../../../server/auth";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  const auth = code && code.length <= 2048 ? await authClient() : null;
  const result = auth && code ? await auth.auth.exchangeCodeForSession(code) : null;

  return new Response(null, {
    status: 303,
    headers: {
      Location: result && !result.error ? "/" : "/?registration=confirm-failed",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
