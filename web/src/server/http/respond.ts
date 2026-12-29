import { errorStatus, type ApiError, type ErrorCode } from "@/shared/contracts/errors";

// Every API answer holds private data, so it is never cached.
export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: privateHeaders });
}

/** A failed request. The code sets the status, and the message is for the user. */
export function failure(code: ErrorCode, message?: string) {
  const body: ApiError = { error: message, code };
  return json(body, errorStatus[code]);
}

export function noContent() {
  return new Response(null, { status: 204, headers: privateHeaders });
}
