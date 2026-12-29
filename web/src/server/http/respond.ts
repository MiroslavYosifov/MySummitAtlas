// Every API answer holds private data, so it is never cached.
export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: privateHeaders });
}

export function noContent() {
  return new Response(null, { status: 204, headers: privateHeaders });
}
