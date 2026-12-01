import { NextResponse } from "next/server";
import { baseUrl, CLAIM_GRANT_TYPE } from "@/lib/server/agent-claims";

/** RFC 8414 metadata plus the auth.md `agent_auth` block. Lists only what this app really offers. */
export async function GET(request: Request) {
  const base = baseUrl(request);
  return NextResponse.json(
    {
      resource: `${base}/api/agent/v1`,
      authorization_servers: [base],
      scopes_supported: ["agent:read"],
      bearer_methods_supported: ["header"],
      issuer: base,
      token_endpoint: `${base}/oauth2/token`,
      grant_types_supported: [CLAIM_GRANT_TYPE],
      agent_auth: {
        skill: `${base}/auth.md`,
        identity_endpoint: `${base}/api/agent/identity`,
        identity_types_supported: ["anonymous"],
      },
    },
    { headers: { "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } },
  );
}
