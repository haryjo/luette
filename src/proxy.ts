import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifyToken } from "@/lib/security/token";

/**
 * Guards the chat page and API in private mode (ACCESS_CODE set).
 * Route handlers check the session again; this only gives a fast redirect.
 */
export async function proxy(request: NextRequest) {
  if (!process.env.ACCESS_CODE?.trim()) return NextResponse.next();

  const session = await verifyToken(request.cookies.get(SESSION_COOKIE)?.value, "session");
  if (session) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 401 });
  }
  const target = new URL("/access", request.url);
  if (request.nextUrl.pathname !== "/") target.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(target);
}

export const config = {
  // Owner-only areas. Testers' routes (/join, /t/…, conversations) check their own cookie.
  matcher: ["/", "/chat/:path*", "/api/chat/:path*", "/api/connections/:path*"],
};
