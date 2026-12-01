import { and, eq } from "drizzle-orm";
import { db, integrations, machineScans } from "@db";
import { decryptSecret } from "@/lib/server/crypto";
import { saveMachineScan } from "@/lib/server/machine-scans";
import {
  deviceKey,
  parseAiUsageLog,
  type LogUsage,
  type MachineScanResult,
} from "@/lib/shadow-ai";

/** Company laptops (not log-only records) the tenant already scans. */
async function companyMachines(tenantId: string) {
  const rows = await db
    .select({ machineId: machineScans.machineId, hostname: machineScans.hostname, result: machineScans.result })
    .from(machineScans)
    .where(eq(machineScans.tenantId, tenantId));
  return rows
    .filter((r) => !r.machineId.startsWith("log:"))
    .map((r) => ({ ...r, result: r.result as MachineScanResult }));
}

/** Adds AI-website use found in a proxy/DNS source to each company laptop's own record. */
export async function applyAiUsage(tenantId: string, userId: string, source: string, usage: LogUsage[]) {
  const machines = await companyMachines(tenantId);
  let devices = 0;
  for (const u of usage) {
    const m = machines.find((x) => deviceKey(x.hostname) === u.user);
    if (!m) continue;
    devices += 1;
    const found = new Map(u.tools.map((t) => [t.name, t.hits]));
    await saveMachineScan(
      tenantId,
      userId,
      {
        ...m.result,
        applications: [
          ...m.result.applications.filter((a) => !found.has(a.name)),
          ...u.tools.map((t) => ({
            name: t.name,
            category: "AI website",
            status: "installed" as const,
            detection: `${source} log · ${t.hits} requests`,
            path: null,
          })),
        ],
      },
      `${source} log import`,
    );
  }
  return { users: devices, tools: new Set(usage.flatMap((u) => u.tools.map((t) => t.name))).size };
}

async function json(res: Response, vendor: string) {
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    throw new Error(`${vendor} returned ${res.status}${body ? `: ${body}` : ""}`);
  }
  return res.json();
}

const lines = (records: unknown[]) => records.map((r) => JSON.stringify(r)).join("\n");

/** Last 24h of the vendor's activity as one JSON record per line, for parseAiUsageLog. */
// ponytail: one page per sync (vendor max); paginate if a tenant outgrows a day's page.
async function fetchLogText(vendor: string, c: Record<string, string>): Promise<string> {
  if (vendor === "Cisco Umbrella") {
    const token = await json(
      await fetch("https://api.umbrella.com/auth/v2/token", {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${c.apiKey}:${c.apiSecret}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "grant_type=client_credentials",
      }),
      vendor,
    );
    const data = await json(
      await fetch("https://api.umbrella.com/reports/v2/activity/dns?from=-1days&to=now&limit=5000", {
        headers: { Authorization: `Bearer ${token.access_token}` },
      }),
      vendor,
    );
    return lines(data.data ?? []);
  }
  if (vendor === "Netskope") {
    const base = c.tenantUrl.replace(/\/+$/, "");
    const end = Math.floor(Date.now() / 1000);
    const data = await json(
      await fetch(`${base}/api/v2/events/data/page?starttime=${end - 86_400}&endtime=${end}&limit=5000`, {
        headers: { "Netskope-Api-Token": c.apiToken },
      }),
      vendor,
    );
    return lines(data.result ?? data.data ?? []);
  }
  if (vendor === "Cloudflare Gateway") {
    const data = await json(
      await fetch("https://api.cloudflare.com/client/v4/graphql", {
        method: "POST",
        headers: { Authorization: `Bearer ${c.apiToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `query($a:String!,$since:Time!){viewer{accounts(filter:{accountTag:$a}){
            gatewayResolverQueriesAdaptiveGroups(limit:10000,filter:{datetime_geq:$since}){
              count dimensions{queryName deviceName}}}}}`,
          variables: { a: c.accountId, since: new Date(Date.now() - 86_400_000).toISOString() },
        }),
      }),
      vendor,
    );
    if (data.errors?.length) throw new Error(`${vendor}: ${data.errors[0].message}`);
    return lines(data.data?.viewer?.accounts?.[0]?.gatewayResolverQueriesAdaptiveGroups ?? []);
  }
  throw new Error(`${vendor} is not a proxy/DNS integration`);
}

/** Pulls the vendor's last day of logs into Shadow AI and records the sync on the integration. */
export async function pullNetworkLogs(tenantId: string, integrationId: string) {
  const row = await db.query.integrations.findFirst({
    where: and(eq(integrations.tenantId, tenantId), eq(integrations.id, integrationId)),
  });
  if (!row?.credentialsEncrypted) throw new Error("Connect this integration first.");
  const now = new Date().toISOString();
  try {
    const creds = JSON.parse(decryptSecret(row.credentialsEncrypted)) as Record<string, string>;
    const machines = await companyMachines(tenantId);
    if (!machines.length) throw new Error("Scan company laptops first: only their traffic is used.");
    const usage = parseAiUsageLog(await fetchLogText(row.name, creds), machines.map((m) => m.hostname));
    const r = await applyAiUsage(tenantId, row.createdBy, row.name, usage);
    await db
      .update(integrations)
      .set({ lastSyncAt: now, syncStatus: "success", errorMessage: null })
      .where(eq(integrations.id, integrationId));
    return { status: "completed" as const, agentsDiscovered: r.tools, ...r };
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    await db
      .update(integrations)
      .set({ lastSyncAt: now, syncStatus: "failed", errorMessage })
      .where(eq(integrations.id, integrationId));
    return { status: "failed" as const, agentsDiscovered: 0, errorMessage };
  }
}
