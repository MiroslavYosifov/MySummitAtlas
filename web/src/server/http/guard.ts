import { requestOrigin } from "./origin";

/** Largest request body for each kind of write, in bytes. */
export const bodyLimits = {
  share: 1024,
  form: 8192,
  labs: 1_100_000,
  record: 1_450_000,
} as const;

type Rules = {
  /** Browsers always send Origin with a POST. Public endpoints require it. */
  requireOrigin?: boolean;
};

const mediaType = (req: Request) => req.headers.get("content-type")?.split(";")[0].trim().toLowerCase();

/** Accept JSON writes sent by our own pages. Clients without browser headers may omit them. */
export function trustedJson(req: Request, { requireOrigin = false }: Rules = {}) {
  const origin = req.headers.get("origin");
  const site = req.headers.get("sec-fetch-site");
  return (
    mediaType(req) === "application/json" &&
    (origin === null ? !requireOrigin : origin === requestOrigin(req)) &&
    (site === null || site === "same-origin")
  );
}

/** Accept a form submitted from our own pages. */
export function trustedForm(req: Request) {
  return (
    req.headers.get("origin") === requestOrigin(req) &&
    mediaType(req) === "application/x-www-form-urlencoded"
  );
}

/** The body, or null when it exceeds the limit in bytes. */
export async function readBody(req: Request, limit: number) {
  if (Number(req.headers.get("content-length")) > limit) return null;
  const text = await req.text();
  return new TextEncoder().encode(text).length > limit ? null : text;
}

/** The parsed value, or undefined when the text is not JSON. */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
