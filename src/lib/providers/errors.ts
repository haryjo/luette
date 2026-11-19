/** Error raised when an upstream API answers with a non-2xx status or a bad payload. */
export class UpstreamError extends Error {
  constructor(
    message: string,
    public readonly status = 502,
  ) {
    super(message);
    this.name = "UpstreamError";
  }
}

/**
 * Throws a readable UpstreamError for a failed response. The upstream body is
 * truncated and only its error message is kept, so we never echo large payloads.
 */
export async function assertOk(response: Response, providerLabel: string): Promise<void> {
  if (response.ok) return;
  let detail = "";
  try {
    const text = (await response.text()).slice(0, 2000);
    try {
      const json = JSON.parse(text);
      detail = json?.error?.message ?? json?.error ?? json?.message ?? json?.detail ?? "";
      if (typeof detail !== "string") detail = JSON.stringify(detail);
    } catch {
      detail = text;
    }
  } catch {
    // ignore body read errors
  }
  const status = response.status === 429 ? 429 : 502;
  const suffix = detail ? `: ${detail.slice(0, 300)}` : "";
  throw new UpstreamError(`${providerLabel} a répondu ${response.status}${suffix}`, status);
}
