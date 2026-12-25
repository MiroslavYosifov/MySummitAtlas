import { NextResponse } from "next/server";
import { authClient } from "../../../server/auth";
import { requestOrigin } from "../../../server/request-origin";
import { workspaceReturnTo } from "../../routes";

export async function POST(request: Request) {
  const url = new URL(request.url);
  if (request.headers.get("origin") !== requestOrigin(request) ||
    request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") {
    return new Response(null, { status: 403 });
  }
  const body = await request.text();
  if (body.length > 8192) return new Response(null, { status: 413 });
  const fields = new URLSearchParams(body);
  const destination = new URL(workspaceReturnTo(fields.get("returnTo")), url);
  const email = fields.get("email")?.trim();
  const password = fields.get("password");
  const auth = await authClient();
  if (!auth) destination.searchParams.set("signIn", "unavailable");
  else if (!email || email.length > 254 || !password || password.length > 256)
    destination.searchParams.set("signIn", "invalid");
  else {
    const { error } = await auth.auth.signInWithPassword({ email, password });
    if (error) destination.searchParams.set("signIn", "invalid");
  }
  return new NextResponse(null, { status: 303, headers: {
    Location: destination.pathname + destination.search + destination.hash,
    "Cache-Control": "private, no-store",
  } });
}
