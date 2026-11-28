/**
 * Proxy/DNS tools Governly pulls AI-website use from (Admin → Integrations). Each one's API
 * returns per-device lookups; only lines naming a company laptop Governly already scans count.
 * Zscaler is absent on purpose: ZIA has no API for web logs (only NSS streaming), so it is
 * covered by the "Upload a log file" card instead.
 */
export const NETWORK_LOG_PROVIDERS: Record<
  string,
  { description: string; fields: { key: string; label: string; help: string; secret?: boolean }[] }
> = {
  "Cisco Umbrella": {
    description:
      "Pulls DNS activity from Cisco Umbrella every sync and adds the AI websites each company laptop used to Shadow AI.",
    fields: [
      { key: "apiKey", label: "API key", help: "Umbrella → Admin → API Keys. Needs the Reports read scope." },
      { key: "apiSecret", label: "API secret", help: "Shown once when the key is created.", secret: true },
    ],
  },
  Netskope: {
    description:
      "Pulls web transaction events from Netskope and adds the AI websites each company laptop used to Shadow AI.",
    fields: [
      { key: "tenantUrl", label: "Tenant URL", help: "For example https://yourcompany.goskope.com" },
      { key: "apiToken", label: "REST API v2 token", help: "Settings → Tools → REST API v2, with read access to events.", secret: true },
    ],
  },
  "Cloudflare Gateway": {
    description:
      "Pulls Zero Trust Gateway DNS queries from Cloudflare and adds the AI websites each company laptop used to Shadow AI.",
    fields: [
      { key: "accountId", label: "Account ID", help: "Cloudflare dashboard → Overview, right-hand side." },
      { key: "apiToken", label: "API token", help: "A token with Account Analytics: Read.", secret: true },
    ],
  },
};

export const isNetworkLogProvider = (name: string) => name in NETWORK_LOG_PROVIDERS;
