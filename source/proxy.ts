import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { legacyLocation } from "@/domain/routes";
import { authConfig } from "@/server/auth";
import { requestOrigin } from "@/server/request-origin";

export async function proxy(request: NextRequest) {
  const location = legacyLocation(request);
  if (location) return NextResponse.redirect(new URL(location, requestOrigin(request)), 307);

  const auth = authConfig();
  let response = NextResponse.next({ request });
  if (!auth || !request.cookies.getAll().some(({ name }) => name.startsWith("sb-") && name.includes("-auth-token")))
    return response;

  const supabase = createServerClient(...auth, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (updates, headers) => {
        for (const { name, value } of updates) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of updates) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });
  await supabase.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/", "/workspace/:path*", "/simulator-editor/:path*", "/api/:path*"],
};
