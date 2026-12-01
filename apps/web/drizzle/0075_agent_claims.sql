-- Agent registration (auth.md): agents request access, a signed-in person approves, the agent
-- collects a read-only API key once. The key is held encrypted in key_cipher until collected.
CREATE TABLE IF NOT EXISTS "agent_claims" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_code" text NOT NULL,
  "claim_token_hash" text NOT NULL,
  "agent_name" text NOT NULL,
  "agent_description" text,
  "status" text DEFAULT 'pending' NOT NULL,
  "tenant_id" text,
  "approved_by" text,
  "api_key_id" uuid,
  "key_cipher" text,
  "requester_hash" text NOT NULL,
  "last_polled_at" timestamp with time zone,
  "expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_agent_claims_user_code" ON "agent_claims" ("user_code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_agent_claims_token" ON "agent_claims" ("claim_token_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_agent_claims_requester" ON "agent_claims" ("requester_hash", "created_at");
