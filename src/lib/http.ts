/** Small helpers shared by route handlers. */

export function jsonError(status: number, message: string, extra?: Record<string, unknown>, headers?: HeadersInit) {
  return Response.json({ error: message, ...extra }, { status, headers });
}

/** Base URL used in share links: PUBLIC_URL, otherwise the request origin. */
export function baseUrl(request: Request, publicUrl: string): string {
  if (publicUrl) return publicUrl;
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? url.protocol.replace(":", "");
  return `${proto}://${host}`;
}
