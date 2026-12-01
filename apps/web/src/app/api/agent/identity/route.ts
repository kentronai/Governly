import { NextResponse } from "next/server";
import { z } from "zod";
import { baseUrl, createClaim, POLL_INTERVAL_SECONDS } from "@/lib/server/agent-claims";

/** auth.md step 3: an agent asks for access. Nothing is granted until a signed-in person approves. */

const Body = z.object({
  type: z.literal("anonymous").optional(),
  agent_name: z.string().trim().min(1).max(80),
  agent_description: z.string().trim().max(300).optional(),
});

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_request", error_description: "Send JSON: {\"type\":\"anonymous\",\"agent_name\":\"...\"}" },
      { status: 400 },
    );
  }
  const claim = await createClaim(request, {
    agentName: parsed.data.agent_name,
    agentDescription: parsed.data.agent_description,
  });
  if ("error" in claim) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "retry-after": "3600" } });
  }
  const verificationUri = `${baseUrl(request)}/agent-claim`;
  return NextResponse.json({
    claim_token: claim.claimToken,
    claim: {
      user_code: claim.userCode,
      verification_uri: verificationUri,
      verification_uri_complete: `${verificationUri}?code=${claim.userCode}`,
    },
    expires_in: claim.expiresIn,
    interval: POLL_INTERVAL_SECONDS,
  });
}
