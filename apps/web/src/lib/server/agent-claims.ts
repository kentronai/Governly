import crypto from "crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { agentClaims, apiKeys, db } from "@db";
import { decryptSecret } from "@/lib/server/crypto";

/**
 * Agent registration (auth.md). An agent asks for access (createClaim), a signed-in person approves
 * it in the app (see actions/agent-claims.ts), then the agent collects a read-only API key once
 * (exchangeClaim). Keys are ordinary api_keys rows limited to AGENT_READ_PERMISSION.
 */

export const AGENT_READ_PERMISSION = "agent:read";
export const CLAIM_GRANT_TYPE = "urn:workos:agent-auth:grant-type:claim";
export const CLAIM_TTL_SECONDS = 15 * 60;
export const KEY_TTL_DAYS = 30;
export const MAX_CLAIMS_PER_HOUR = 10;
export const POLL_INTERVAL_SECONDS = 5;

// No vowels or look-alikes (0/O, 1/I), so a code read aloud or typed by hand is hard to get wrong.
const CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXZ23456789";

export const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest("hex");

/** "WDJB-MJHT": 8 random characters, grouped in two. */
export function newUserCode(): string {
  const pick = () => CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  const chars = Array.from({ length: 8 }, pick).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4)}`;
}

/** Accepts "wdjb mjht", "WDJB-MJHT" etc.; returns null when it can't be a valid code. */
export function normalizeUserCode(input: string | null | undefined): string | null {
  const chars = (input ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (chars.length !== 8 || [...chars].some((c) => !CODE_ALPHABET.includes(c))) return null;
  return `${chars.slice(0, 4)}-${chars.slice(4)}`;
}

/** The site's own origin. Prefers NEXT_PUBLIC_APP_URL (install.sh always sets it). */
export function baseUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

/** Hash of the caller's address, used only to rate-limit sign-up requests. nginx sets x-real-ip. */
export function requesterHash(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim();
  const ip = request.headers.get("x-real-ip") ?? forwarded ?? "unknown";
  return sha256(`agent-claim:${ip}`);
}

export type ClaimRow = typeof agentClaims.$inferSelect;
export type PollState =
  | { state: "expired" }
  | { state: "denied" }
  | { state: "used" }
  | { state: "slow_down" }
  | { state: "pending" }
  | { state: "approved" };

/** What a poll of this claim should return right now. Pure, so it is unit-tested. */
export function pollState(claim: Pick<ClaimRow, "status" | "expiresAt" | "lastPolledAt">, now = new Date()): PollState {
  if (claim.status === "exchanged") return { state: "used" };
  if (claim.status === "denied") return { state: "denied" };
  if (now > new Date(claim.expiresAt)) return { state: "expired" };
  if (claim.status === "approved") return { state: "approved" };
  const last = claim.lastPolledAt ? new Date(claim.lastPolledAt).getTime() : 0;
  if (now.getTime() - last < POLL_INTERVAL_SECONDS * 1000) return { state: "slow_down" };
  return { state: "pending" };
}

export async function createClaim(
  request: Request,
  input: { agentName: string; agentDescription?: string | null },
) {
  const requester = requesterHash(request);
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(agentClaims)
    .where(and(eq(agentClaims.requesterHash, requester), gt(agentClaims.createdAt, hourAgo)));
  if (count >= MAX_CLAIMS_PER_HOUR) return { error: "rate_limited" as const };

  const claimToken = `ct_${crypto.randomBytes(32).toString("base64url")}`;
  const expiresAt = new Date(Date.now() + CLAIM_TTL_SECONDS * 1000).toISOString();
  // A user-code collision is astronomically unlikely (28^8) but the unique index would reject it: retry once.
  for (let attempt = 0; attempt < 2; attempt++) {
    const userCode = newUserCode();
    try {
      await db.insert(agentClaims).values({
        userCode,
        claimTokenHash: sha256(claimToken),
        agentName: input.agentName,
        agentDescription: input.agentDescription ?? null,
        requesterHash: requester,
        expiresAt,
      });
      return { claimToken, userCode, expiresIn: CLAIM_TTL_SECONDS };
    } catch (e) {
      if (attempt === 1) throw e;
    }
  }
  return { error: "rate_limited" as const };
}

export type ExchangeResult =
  | { accessToken: string; expiresIn: number; tenantId: string }
  | { error: "authorization_pending" | "slow_down" | "access_denied" | "expired_token" | "invalid_grant" };

export async function exchangeClaim(claimToken: string): Promise<ExchangeResult> {
  const [claim] = await db
    .select()
    .from(agentClaims)
    .where(eq(agentClaims.claimTokenHash, sha256(claimToken)))
    .limit(1);
  if (!claim) return { error: "invalid_grant" };

  const { state } = pollState(claim);
  if (state === "pending" || state === "slow_down") {
    await db.update(agentClaims).set({ lastPolledAt: new Date().toISOString() }).where(eq(agentClaims.id, claim.id));
    return { error: state === "pending" ? "authorization_pending" : "slow_down" };
  }
  if (state === "denied") return { error: "access_denied" };
  if (state === "expired") return { error: "expired_token" };
  if (state === "used" || !claim.keyCipher || !claim.tenantId || !claim.apiKeyId) return { error: "invalid_grant" };

  // Collect once: only the request that flips approved -> exchanged gets the key.
  const claimed = await db
    .update(agentClaims)
    .set({ status: "exchanged", keyCipher: null })
    .where(and(eq(agentClaims.id, claim.id), eq(agentClaims.status, "approved")))
    .returning({ id: agentClaims.id });
  if (claimed.length === 0) return { error: "invalid_grant" };

  const [key] = await db.select({ expiresAt: apiKeys.expiresAt }).from(apiKeys).where(eq(apiKeys.id, claim.apiKeyId)).limit(1);
  const expiresIn = key?.expiresAt
    ? Math.max(0, Math.floor((new Date(key.expiresAt).getTime() - Date.now()) / 1000))
    : KEY_TTL_DAYS * 86400;
  return { accessToken: decryptSecret(claim.keyCipher), expiresIn, tenantId: claim.tenantId };
}

/** The agent key sent as `Authorization: Bearer ...`, or null when missing, inactive, expired or not an agent key. */
export async function agentKeyFor(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;
  const [key] = await db
    .select()
    .from(apiKeys)
    .where(and(eq(apiKeys.keyHash, sha256(token)), eq(apiKeys.isActive, true)))
    .limit(1);
  if (!key || !key.permissions.includes(AGENT_READ_PERMISSION)) return null;
  if (key.expiresAt && new Date(key.expiresAt) < new Date()) return null;
  return key;
}

export function unauthorized(request: Request) {
  return new Response(JSON.stringify({ error: "invalid_token" }), {
    status: 401,
    headers: {
      "content-type": "application/json",
      "www-authenticate": `Bearer resource_metadata="${baseUrl(request)}/.well-known/oauth-protected-resource"`,
    },
  });
}
