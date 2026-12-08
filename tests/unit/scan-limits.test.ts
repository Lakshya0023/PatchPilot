import { describe, expect, it, vi } from "vitest";
import {
  checkScanQuota,
  evaluateScanQuota,
  SCAN_LIMIT,
  type RecentScan,
} from "@/lib/scanner/scan-limits";

const NOW = Date.parse("2026-12-08T12:00:00Z");
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const MIN = 60_000;

function scans(count: number, opts: { startAgoMs?: number; stepMs?: number; status?: string } = {}) {
  const { startAgoMs = 9 * MIN, stepMs = 30_000, status = "completed" } = opts;
  return Array.from({ length: count }, (_, i): RecentScan => ({
    started_at: ago(startAgoMs - i * stepMs),
    status,
  }));
}

describe("evaluateScanQuota", () => {
  it("allows a user with no recent scans", () => {
    expect(evaluateScanQuota([], NOW)).toEqual({ allowed: true });
  });

  it("allows up to the limit minus one", () => {
    expect(evaluateScanQuota(scans(SCAN_LIMIT.maxScans - 1), NOW).allowed).toBe(true);
  });

  it("blocks once the limit is reached and says when to retry", () => {
    // oldest scan started 9 minutes ago -> a slot opens in 1 minute
    const result = evaluateScanQuota(scans(SCAN_LIMIT.maxScans), NOW);
    expect(result.allowed).toBe(false);
    if (result.allowed) return;
    expect(result.status).toBe(429);
    expect(result.retryAfterSeconds).toBe(60);
    expect(result.error).toMatch(/1 minute\b/);
  });

  it("ignores scans older than the window", () => {
    const old = scans(20, { startAgoMs: 60 * MIN });
    expect(evaluateScanQuota(old, NOW).allowed).toBe(true);
  });

  it("blocks a second scan while one is running", () => {
    const result = evaluateScanQuota([{ started_at: ago(30_000), status: "running" }], NOW);
    expect(result.allowed).toBe(false);
    if (result.allowed) return;
    expect(result.status).toBe(409);
    expect(result.retryAfterSeconds).toBe((SCAN_LIMIT.staleRunningMs - 30_000) / 1000);
  });

  it("does not let a crashed scan stuck on 'running' block forever", () => {
    const stuck = [{ started_at: ago(SCAN_LIMIT.staleRunningMs + MIN), status: "running" }];
    expect(evaluateScanQuota(stuck, NOW).allowed).toBe(true);
  });

  it("skips rows with unreadable timestamps", () => {
    expect(evaluateScanQuota([{ started_at: "not-a-date", status: "running" }], NOW).allowed).toBe(
      true
    );
  });
});

describe("checkScanQuota", () => {
  function fakeSupabase(result: { data: unknown; error: unknown }) {
    const chain = {
      select: vi.fn(() => chain),
      eq: vi.fn(() => chain),
      gte: vi.fn(() => chain),
      order: vi.fn(() => chain),
      limit: vi.fn(async () => result),
    };
    return { client: { from: vi.fn(() => chain) }, chain };
  }

  it("queries only this user's scans inside the window", async () => {
    const { client, chain } = fakeSupabase({ data: [], error: null });
    const result = await checkScanQuota(client as never, "user-1", NOW);
    expect(result.allowed).toBe(true);
    expect(client.from).toHaveBeenCalledWith("scans");
    expect(chain.eq).toHaveBeenCalledWith("started_by", "user-1");
    expect(chain.gte).toHaveBeenCalledWith("started_at", ago(SCAN_LIMIT.windowMs));
  });

  it("refuses the scan when the check itself fails", async () => {
    const { client } = fakeSupabase({ data: null, error: { code: "500" } });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await checkScanQuota(client as never, "user-1", NOW);
    spy.mockRestore();
    expect(result.allowed).toBe(false);
  });

  it("lets the scan through when the scans table doesn't exist yet", async () => {
    const { client } = fakeSupabase({ data: null, error: { code: "PGRST205" } });
    expect((await checkScanQuota(client as never, "user-1", NOW)).allowed).toBe(true);
  });
});
