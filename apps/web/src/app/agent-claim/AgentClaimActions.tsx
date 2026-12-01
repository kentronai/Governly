"use client";

import { useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { approveAgentClaim, denyAgentClaim } from "@/lib/actions/agent-claims";
import { errorToast, successToast } from "@/lib/utils/toast";

export function AgentClaimActions({ code }: { code: string }) {
  const [done, setDone] = useState<"approved" | "denied" | null>(null);
  const [pending, start] = useTransition();

  const run = (kind: "approved" | "denied") =>
    start(async () => {
      try {
        await (kind === "approved" ? approveAgentClaim(code) : denyAgentClaim(code));
        setDone(kind);
        successToast(null, "Agent", kind === "approved" ? "approved" : "denied");
      } catch (e) {
        errorToast(e);
      }
    });

  if (done) {
    return (
      <p className="text-sm text-muted-foreground">
        {done === "approved"
          ? "Approved. The agent can collect its key now. You can revoke it any time on the API Keys page."
          : "Denied. Nothing was shared with the agent."}
      </p>
    );
  }
  return (
    <div className="flex gap-2">
      <Button onClick={() => run("approved")} disabled={pending}>
        <Check className="mr-2 h-4 w-4" />
        Approve
      </Button>
      <Button variant="outline" onClick={() => run("denied")} disabled={pending}>
        <X className="mr-2 h-4 w-4" />
        Deny
      </Button>
    </div>
  );
}
