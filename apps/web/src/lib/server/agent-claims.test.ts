/** @jest-environment node */

jest.mock("@db", () => ({ db: {}, agentClaims: {}, apiKeys: {} }));
jest.mock("@/lib/server/crypto", () => ({ decryptSecret: (s: string) => s }));

import {
  baseUrl,
  newUserCode,
  normalizeUserCode,
  pollState,
  POLL_INTERVAL_SECONDS,
  requesterHash,
  sha256,
} from "./agent-claims";

const future = () => new Date(Date.now() + 60_000).toISOString();
const past = () => new Date(Date.now() - 60_000).toISOString();
const longAgo = new Date(Date.now() - 60 * 60_000).toISOString();

describe("user codes", () => {
  it("generates XXXX-XXXX from the unambiguous alphabet", () => {
    for (let i = 0; i < 200; i++) expect(newUserCode()).toMatch(/^[BCDFGHJKLMNPQRSTVWXZ2-9]{4}-[BCDFGHJKLMNPQRSTVWXZ2-9]{4}$/);
  });
  it("normalizes casing, spaces and dashes, and rejects bad input", () => {
    expect(normalizeUserCode("wdjb mjht")).toBe("WDJB-MJHT");
    expect(normalizeUserCode("WDJBMJHT")).toBe("WDJB-MJHT");
    expect(normalizeUserCode("WDJB-MJH")).toBeNull();
    expect(normalizeUserCode("AAAA-BBBB")).toBeNull(); // vowels are not in the alphabet
    expect(normalizeUserCode(undefined)).toBeNull();
  });
});

describe("pollState", () => {
  it("is pending for a fresh claim, and slows down callers who poll too fast", () => {
    expect(pollState({ status: "pending", expiresAt: future(), lastPolledAt: null }).state).toBe("pending");
    expect(pollState({ status: "pending", expiresAt: future(), lastPolledAt: longAgo }).state).toBe("pending");
    expect(pollState({ status: "pending", expiresAt: future(), lastPolledAt: new Date().toISOString() }).state).toBe("slow_down");
    expect(POLL_INTERVAL_SECONDS).toBeGreaterThan(0);
  });
  it("expires pending claims but still lets an approved one be collected until it lapses", () => {
    expect(pollState({ status: "pending", expiresAt: past(), lastPolledAt: null }).state).toBe("expired");
    expect(pollState({ status: "approved", expiresAt: future(), lastPolledAt: null }).state).toBe("approved");
    expect(pollState({ status: "approved", expiresAt: past(), lastPolledAt: null }).state).toBe("expired");
  });
  it("reports denied and already-collected claims whatever their expiry", () => {
    expect(pollState({ status: "denied", expiresAt: future(), lastPolledAt: null }).state).toBe("denied");
    expect(pollState({ status: "exchanged", expiresAt: past(), lastPolledAt: null }).state).toBe("used");
  });
});

describe("request helpers", () => {
  const req = (headers: Record<string, string>) => new Request("https://x.test/", { headers });
  const original = process.env.NEXT_PUBLIC_APP_URL;
  afterEach(() => {
    if (original === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = original;
  });

  it("uses NEXT_PUBLIC_APP_URL (trailing slash stripped), else the forwarded host", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://aigov.kentron.ai/";
    expect(baseUrl(req({}))).toBe("https://aigov.kentron.ai");
    delete process.env.NEXT_PUBLIC_APP_URL;
    expect(baseUrl(req({ "x-forwarded-host": "app.example.com", "x-forwarded-proto": "https" }))).toBe("https://app.example.com");
  });
  it("hashes the caller address for rate limiting and never stores it raw", () => {
    const a = requesterHash(req({ "x-real-ip": "1.2.3.4" }));
    expect(a).toBe(requesterHash(req({ "x-real-ip": "1.2.3.4" })));
    expect(a).not.toBe(requesterHash(req({ "x-real-ip": "5.6.7.8" })));
    expect(a).not.toContain("1.2.3.4");
    expect(sha256("a")).toHaveLength(64);
  });
});
