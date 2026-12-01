import { NextResponse } from "next/server";
import { baseUrl } from "@/lib/server/agent-claims";

/** RFC 9728 metadata: which API agents can call and who issues its tokens (this app). */
export async function GET(request: Request) {
  const base = baseUrl(request);
  return NextResponse.json(
    {
      resource: `${base}/api/agent/v1`,
      resource_name: "Governly",
      resource_documentation: "https://governly.si/docs/",
      authorization_servers: [base],
      scopes_supported: ["agent:read"],
      bearer_methods_supported: ["header"],
    },
    { headers: { "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } },
  );
}
