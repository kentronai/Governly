import { NextResponse } from "next/server";
import { agentKeyFor, unauthorized } from "@/lib/server/agent-claims";

/** Who the agent key belongs to. Also what a 401 here points agents at for discovery. */
export async function GET(request: Request) {
  const key = await agentKeyFor(request);
  if (!key) return unauthorized(request);
  return NextResponse.json({
    tenant_id: key.tenantId,
    key_name: key.name,
    scopes: key.permissions,
    expires_at: key.expiresAt,
    endpoints: ["/api/agent/v1/inventory"],
  });
}
