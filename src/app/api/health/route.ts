export const dynamic = "force-dynamic";

/** GET /api/health: liveness probe used by Docker. */
export function GET() {
  return Response.json({ status: "ok" });
}
