import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { agents, apiKeys, db } from "@db";
import { agentKeyFor, unauthorized } from "@/lib/server/agent-claims";

/** Read-only list of the workspace's AI agents, for keys that carry the agent:read scope. */
export async function GET(request: Request) {
  const key = await agentKeyFor(request);
  if (!key) return unauthorized(request);

  const rows = await db
    .select({
      id: agents.id,
      name: agents.name,
      platform: agents.platform,
      status: agents.status,
      autonomyLevel: agents.autonomyLevel,
      model: agents.model,
      lastUsedAt: agents.lastUsedAt,
    })
    .from(agents)
    .where(eq(agents.tenantId, key.tenantId))
    .orderBy(desc(agents.lastUsedAt))
    .limit(200);
  await db.update(apiKeys).set({ lastUsedAt: new Date().toISOString() }).where(eq(apiKeys.id, key.id));
  return NextResponse.json({ agents: rows });
}
