/**
 * Every failed API request answers with a `code` that never changes. Clients choose what to do
 * by the code. The `error` text next to it is for people and may be reworded.
 */
export const errorStatus = {
  invalid_request: 400,
  sign_in_required: 401,
  request_refused: 403,
  not_found: 404,
  /** The record changed since it was loaded. */
  conflict: 409,
  /** The account or the record has no room for more. */
  capacity: 409,
  too_large: 413,
  /** A link points to a record that does not exist. */
  invalid_reference: 422,
  server_error: 500,
  unavailable: 503,
  /** AI is not connected for this account. */
  ai_unavailable: 403,
  /** Another request is running, or the canvas changed. */
  ai_busy: 409,
  /** The monthly allowance does not cover the request. */
  ai_budget: 429,
  /** The provider limits how often it is called. */
  ai_rate_limited: 429,
  /** The provider answered, but the answer cannot be used. */
  ai_failed: 502,
  /** The connection to the provider broke. The request may be charged and must not be repeated automatically. */
  ai_interrupted: 504,
} as const;

export type ErrorCode = keyof typeof errorStatus;
export type ApiError = { code: ErrorCode; error?: string };
