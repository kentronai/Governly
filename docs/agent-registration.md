# Agent registration

AI agents can ask a Governly workspace for access without anyone copying keys around. A person
approves the request in the app, and the agent receives a **read-only API key** that expires after
30 days. It follows the [auth.md](https://github.com/workos/auth.md) convention.

## How it works

1. The agent reads `https://<your-install>/auth.md` (it is public, along with
   `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server`).
2. It calls `POST /api/agent/identity` with `{"type":"anonymous","agent_name":"..."}` and gets a
   `claim_token` plus a short code such as `WDJB-MJHT` and an approval link.
3. It shows you the code. You open the link, sign in, check the agent name and code, and click
   **Approve** (or **Deny**). Codes last 15 minutes.
4. The agent polls `POST /oauth2/token` (`grant_type=urn:workos:agent-auth:grant-type:claim`) and
   receives the key once.
5. It calls `GET /api/agent/v1` (who the key is for) and `GET /api/agent/v1/inventory` (the
   workspace's AI agents) with `Authorization: Bearer <key>`.

## Safety

- Nothing is granted until a signed-in workspace member approves. Approve only requests you started.
- Keys carry only the `agent:read` permission, expire after 30 days and are limited to 60 requests
  a minute. They show up on the **API Keys** page as `Agent: <name>`; revoke one there at any time
  and it stops working immediately.
- Each approval and denial is written to the audit log (`agent_claim.approved`, `agent_claim.denied`).
- Sign-up requests are limited to 10 per hour per address. Addresses are stored only as a hash.
- The key is held encrypted until the agent collects it, then deleted. A second collection fails.

## Configuration

Set `NEXT_PUBLIC_APP_URL` to the public address of your install (`install.sh` does this). The
discovery files and approval links are built from it.

Database: migration `0075_agent_claims` adds the `agent_claims` table.
