"use server";

import crypto from "crypto";
import { and, eq, gt } from "drizzle-orm";
import { agentClaims, apiKeys, db, tenants } from "@db";
import { requireActiveTenant } from "@/lib/server/tenant-access";
import { createAuditEvent } from "@/lib/server/audit";
import { encryptSecret } from "@/lib/server/crypto";
import {
  AGENT_READ_PERMISSION,
  KEY_TTL_DAYS,
  normalizeUserCode,
  sha256,
} from "@/lib/server/agent-claims";

/** Everything the approval page shows for a code, or null if it is unknown, used or expired. */
export async function getClaimForApproval(rawCode: string) {
  const { tenantId } = await requireActiveTenant();
  const code = normalizeUserCode(rawCode);
  if (!code) return null;
  const [claim] = await db
    .select()
    .from(agentClaims)
    .where(
      and(
        eq(agentClaims.userCode, code),
        eq(agentClaims.status, "pending"),
        gt(agentClaims.expiresAt, new Date().toISOString()),
      ),
    )
    .limit(1);
  if (!claim) return null;
  const [tenant] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, tenantId)).limit(1);
  return {
    code,
    agentName: claim.agentName,
    agentDescription: claim.agentDescription,
    requestedAt: claim.createdAt,
    workspace: tenant?.name ?? tenantId,
    keyDays: KEY_TTL_DAYS,
  };
}

/** Approve: create a read-only API key for the caller's active workspace and hand it to the claim. */
export async function approveAgentClaim(rawCode: string) {
  const { userId, tenantId } = await requireActiveTenant();
  const code = normalizeUserCode(rawCode);
  if (!code) throw new Error("Invalid code");

  const key = `sk_live_${crypto.randomBytes(32).toString("base64url")}`;
  const [claim] = await db
    .select()
    .from(agentClaims)
    .where(and(eq(agentClaims.userCode, code), eq(agentClaims.status, "pending"), gt(agentClaims.expiresAt, new Date().toISOString())))
    .limit(1);
  if (!claim) throw new Error("This request has expired or was already handled");

  const [apiKey] = await db
    .insert(apiKeys)
    .values({
      tenantId,
      name: `Agent: ${claim.agentName}`,
      keyHash: sha256(key),
      keyPrefix: key.substring(0, 12),
      permissions: [AGENT_READ_PERMISSION],
      rateLimitPerMinute: 60,
      expiresAt: new Date(Date.now() + KEY_TTL_DAYS * 86400 * 1000).toISOString(),
      isActive: true,
      createdBy: userId,
      metadata: { agentClaimId: claim.id },
    })
    .returning({ id: apiKeys.id });

  const updated = await db
    .update(agentClaims)
    .set({ status: "approved", tenantId, approvedBy: userId, apiKeyId: apiKey.id, keyCipher: encryptSecret(key) })
    .where(and(eq(agentClaims.id, claim.id), eq(agentClaims.status, "pending")))
    .returning({ id: agentClaims.id });
  if (updated.length === 0) {
    await db.delete(apiKeys).where(eq(apiKeys.id, apiKey.id)); // lost a race with another click
    throw new Error("This request was already handled");
  }

  try {
    await createAuditEvent({
      tenantId,
      actorUserId: userId,
      action: "agent_claim.approved",
      targetType: "api_key",
      targetId: apiKey.id,
      metadata: { agent: claim.agentName, permissions: [AGENT_READ_PERMISSION] },
    });
  } catch (e) {
    console.error("Failed to write audit event (agent_claim.approved):", e);
  }
  return { ok: true as const };
}

export async function denyAgentClaim(rawCode: string) {
  const { userId, tenantId } = await requireActiveTenant();
  const code = normalizeUserCode(rawCode);
  if (!code) throw new Error("Invalid code");
  const denied = await db
    .update(agentClaims)
    .set({ status: "denied", approvedBy: userId, tenantId })
    .where(and(eq(agentClaims.userCode, code), eq(agentClaims.status, "pending")))
    .returning({ id: agentClaims.id, agentName: agentClaims.agentName });
  if (denied.length === 0) throw new Error("This request has expired or was already handled");
  try {
    await createAuditEvent({
      tenantId,
      actorUserId: userId,
      action: "agent_claim.denied",
      targetType: "agent_claim",
      targetId: denied[0].id,
      metadata: { agent: denied[0].agentName },
    });
  } catch (e) {
    console.error("Failed to write audit event (agent_claim.denied):", e);
  }
  return { ok: true as const };
}
