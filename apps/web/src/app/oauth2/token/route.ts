import { NextResponse } from "next/server";
import { CLAIM_GRANT_TYPE, exchangeClaim } from "@/lib/server/agent-claims";

/** auth.md step 5: the agent trades its claim token for the API key once a person has approved. */

export async function POST(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  const body: Record<string, unknown> = type.includes("json")
    ? ((await request.json().catch(() => null)) ?? {})
    : Object.fromEntries(await request.formData().catch(() => new FormData()));

  if (body.grant_type !== CLAIM_GRANT_TYPE || typeof body.claim_token !== "string") {
    return NextResponse.json({ error: "unsupported_grant_type" }, { status: 400 });
  }
  const result = await exchangeClaim(body.claim_token);
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400, headers: { "cache-control": "no-store" } });
  }
  return NextResponse.json(
    { access_token: result.accessToken, token_type: "Bearer", expires_in: result.expiresIn, scope: "agent:read" },
    { headers: { "cache-control": "no-store" } },
  );
}
