export function requestOrigin(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("host");
  // The Next.js Node adapter can normalize a loopback URL to localhost.
  if (host && /^(?:[a-z0-9.-]+|\[[a-f0-9:]+\])(?::\d+)?$/i.test(host)) url.host = host;
  return url.origin;
}
