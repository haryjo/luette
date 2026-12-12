import { isPrivate } from "@/lib/security/access-mode";
import { isHttps, setSessionCookie } from "@/lib/security/session";
import { randomId, verifyToken } from "@/lib/security/token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /join?t=<token>: target of the QR code. A valid share token becomes a
 * guest session cookie (same expiration), then the visitor lands on the playground.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  // Relative Location: stays on the host the visitor used (LAN IP, domain…).
  const redirect = (pathname: string) => new Response(null, { status: 303, headers: { Location: pathname } });

  if (!isPrivate()) return redirect("/");

  const share = await verifyToken(url.searchParams.get("t"), "share");
  if (!share) return redirect("/access?error=link");

  // Each device gets its own sid, so rate limits apply per phone.
  await setSessionCookie({ r: "guest", sid: randomId(), exp: share.exp }, isHttps(request));
  return redirect("/");
}
