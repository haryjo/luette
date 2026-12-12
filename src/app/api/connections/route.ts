import { requireManager } from "@/lib/connections/guard";
import { connectionInputSchema } from "@/lib/connections/schema";
import { createConnection, readConnections, toView } from "@/lib/connections/store";
import { jsonError } from "@/lib/http";
import { publicProviders, staticConnectionViews } from "@/lib/providers/registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/connections: every connection (secrets masked) and the resulting model list. */
export async function GET() {
  const denied = await requireManager();
  if (denied) return denied;
  return Response.json(
    {
      connections: [...staticConnectionViews(), ...readConnections().map(toView)],
      providers: publicProviders(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** POST /api/connections: adds a connection from the interface. */
export async function POST(request: Request) {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = connectionInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Connexion invalide.");
  const connection = createConnection(parsed.data);
  return Response.json({ connection: toView(connection), providers: publicProviders() }, { status: 201 });
}
