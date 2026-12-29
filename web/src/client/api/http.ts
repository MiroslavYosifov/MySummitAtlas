import { errorStatus, type ApiError, type ErrorCode } from "@/shared/contracts/errors";

// Not every answer comes from our own handlers. The host may refuse a request before them.
const codeByStatus: Record<number, ErrorCode> = {
  400: "invalid_request",
  401: "sign_in_required",
  403: "request_refused",
  404: "not_found",
  409: "conflict",
  413: "too_large",
  422: "invalid_reference",
  429: "ai_rate_limited",
  503: "unavailable",
};

/** The server answered, but refused the request. A broken connection throws another error. */
export class ApiFailure extends Error {
  constructor(
    readonly code: ErrorCode,
    /** The server's explanation in Bulgarian, when it gave one. Translate it before showing it. */
    readonly text?: string,
  ) {
    super(text || code);
  }
}

export async function failureOf(response: Response) {
  const body = (await response.json().catch(() => null)) as Partial<ApiError> | null;
  const code =
    body?.code && Object.hasOwn(errorStatus, body.code) ? body.code : (codeByStatus[response.status] ?? "server_error");
  return new ApiFailure(code, body?.error);
}

type Options = {
  method?: "GET" | "POST" | "PUT";
  /** Sent as JSON. A string is already JSON. */
  body?: object | string;
  signal?: AbortSignal;
};

/** Send a request to one of our APIs. Throws an ApiFailure unless it succeeds. */
export async function send(path: string, { body, method = body === undefined ? "GET" : "POST", signal }: Options = {}) {
  const response = await fetch(path, {
    method,
    cache: "no-store",
    signal,
    ...(body === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: typeof body === "string" ? body : JSON.stringify(body),
        }),
  });
  if (!response.ok) throw await failureOf(response);
  return response;
}

/** The JSON answer to a request. */
export async function call<T>(path: string, options?: Options): Promise<T> {
  return (await send(path, options)).json();
}
