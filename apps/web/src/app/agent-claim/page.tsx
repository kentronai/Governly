import { Bot } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getClaimForApproval } from "@/lib/actions/agent-claims";
import { AgentClaimActions } from "./AgentClaimActions";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ code?: string }>;
}

/** Where a person approves an AI agent that asked for access (auth.md claim ceremony). */
export default async function AgentClaimPage({ searchParams }: PageProps) {
  const { code } = await searchParams;
  const claim = code ? await getClaimForApproval(code) : null;

  return (
    <div className="mx-auto max-w-xl space-y-6 p-6">
      <PageHeader
        title="Approve agent access"
        description="An AI agent asked to connect to your Governly workspace."
      />
      {claim ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Bot className="h-5 w-5" />
              {claim.agentName}
            </CardTitle>
            {claim.agentDescription && <CardDescription>{claim.agentDescription}</CardDescription>}
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
              <dt className="text-muted-foreground">Code</dt>
              <dd className="font-mono">{claim.code}</dd>
              <dt className="text-muted-foreground">Workspace</dt>
              <dd>{claim.workspace}</dd>
              <dt className="text-muted-foreground">Access</dt>
              <dd>Read-only: the list of AI agents in this workspace</dd>
              <dt className="text-muted-foreground">Key lasts</dt>
              <dd>{claim.keyDays} days (you can revoke it sooner)</dd>
              <dt className="text-muted-foreground">Asked</dt>
              <dd>{new Date(claim.requestedAt).toLocaleString()}</dd>
            </dl>
            <p className="text-sm text-muted-foreground">
              Only approve if you started this request and the code above matches the one your agent
              showed you.
            </p>
            <AgentClaimActions code={claim.code} />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{code ? "That code didn't work" : "Enter the agent's code"}</CardTitle>
            <CardDescription>
              {code
                ? "It may have expired (codes last 15 minutes) or was already used. Ask the agent for a new one."
                : "Type the code your agent showed you, for example WDJB-MJHT."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form method="get" className="flex gap-2">
              <Input name="code" placeholder="XXXX-XXXX" autoComplete="off" className="font-mono uppercase" />
              <Button type="submit">Continue</Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
