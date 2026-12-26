import { NextResponse } from "next/server";
import { authClient } from "../../../server/auth";
import { requestOrigin } from "../../../server/request-origin";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== requestOrigin(request)) return new Response(null, { status: 403 });
  const auth = await authClient();
  if (auth) {
    const { error } = await auth.auth.signOut({ scope: "local" });
    if (error) return new Response("Could not sign out.", { status: 503 });
  }
  return new NextResponse(null, { status: 303, headers: { Location: "/", "Cache-Control": "private, no-store" } });
}
