import { baseUrl, CLAIM_GRANT_TYPE, KEY_TTL_DAYS, MAX_CLAIMS_PER_HOUR } from "@/lib/server/agent-claims";

/** The instructions an agent reads to register with this Governly install (https://github.com/workos/auth.md). */
export async function GET(request: Request) {
  const base = baseUrl(request);
  const body = `# auth.md

You are an agent. This Governly install supports **agentic registration** with one method: \`anonymous\`
followed by a claim ceremony, where a signed-in person approves you. You get a **read-only** API key that
expires after ${KEY_TTL_DAYS} days. Follow the steps in order.

## Step 1 — Discover

- Protected resource metadata: \`GET ${base}/.well-known/oauth-protected-resource\`
- Authorization server metadata: \`GET ${base}/.well-known/oauth-authorization-server\`

## Step 2 — Pick a method

Use \`anonymous\`. \`identity_assertion\` and \`service_auth\` are not supported.

## Step 3 — Register

\`\`\`http
POST ${base}/api/agent/identity
Content-Type: application/json

{ "type": "anonymous", "agent_name": "Your agent's name", "agent_description": "What you do (optional)" }
\`\`\`

Response:

\`\`\`json
{
  "claim_token": "ct_...",
  "claim": { "user_code": "WDJB-MJHT", "verification_uri": "${base}/agent-claim",
             "verification_uri_complete": "${base}/agent-claim?code=WDJB-MJHT" },
  "expires_in": 900,
  "interval": 5
}
\`\`\`

Limit: ${MAX_CLAIMS_PER_HOUR} requests per hour per address (\`429\` after that).

## Step 4 — Claim ceremony

Show the person the \`user_code\` and \`verification_uri_complete\`. They sign in to Governly, check that the
agent name is yours and approve. Do not open the link yourself or ask for their password.

## Step 5 — Exchange

Poll every \`interval\` seconds until you get a token or an error:

\`\`\`http
POST ${base}/oauth2/token
Content-Type: application/x-www-form-urlencoded

grant_type=${CLAIM_GRANT_TYPE}&claim_token=ct_...
\`\`\`

\`200\` returns \`{ "access_token": "sk_live_...", "token_type": "Bearer", "expires_in": ..., "scope": "agent:read" }\`.
The token is returned **once**. Errors (\`400\`): \`authorization_pending\` keep polling, \`slow_down\` poll less often,
\`access_denied\` the person refused, \`expired_token\` start again at Step 3, \`invalid_grant\` the token was already collected.

## Step 6 — Use the key

\`\`\`http
GET ${base}/api/agent/v1
Authorization: Bearer sk_live_...
\`\`\`

- \`GET /api/agent/v1\`: who the key belongs to
- \`GET /api/agent/v1/inventory\`: the workspace's AI agents (read only)

A \`401\` carries \`WWW-Authenticate: Bearer resource_metadata="..."\`. Go back to Step 1 and register again.

## Revocation

A workspace member can revoke the key at any time on the API Keys page. After that every call returns \`401\`.
`;
  return new Response(body, {
    headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
