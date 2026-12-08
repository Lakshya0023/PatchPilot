import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  getRateLimitHeaders,
  resetRateLimitStore,
} from "@/lib/security/rate-limit";
import { toSafeErrorMessage } from "@/lib/security/errors";

describe("Sliding-window rate limiter", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("permits requests up to limit and blocks excess with Retry-After", () => {
    const cfg = { limit: 2, windowMs: 10_000 };
    const t0 = 1_000_000;

    const first = checkRateLimit("ip-1", cfg, t0);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    const second = checkRateLimit("ip-1", cfg, t0 + 500);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    const blocked = checkRateLimit("ip-1", cfg, t0 + 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(9);
    expect(getRateLimitHeaders(blocked)["Retry-After"]).toBeDefined();

    // Window slides open after windowMs elapses
    const recovered = checkRateLimit("ip-1", cfg, t0 + 10_001);
    expect(recovered.allowed).toBe(true);
  });
});

describe("Safe error sanitizer", () => {
  it("never leaks raw SQL/RLS stack details to clients", () => {
    const rlsMsg = toSafeErrorMessage(
      new Error('new row violates row-level security policy for table "projects"')
    );
    expect(rlsMsg).toBe("You do not have permission to perform this action.");
    expect(rlsMsg).not.toContain("projects");

    const unknownMsg = toSafeErrorMessage(
      new Error("ERROR: relation public.secret_internal_table does not exist"),
      "Request failed."
    );
    expect(unknownMsg).toBe("Request failed.");
  });

  it("explains when Supabase can't send the confirmation email", () => {
    const msg = toSafeErrorMessage({ message: "email rate limit exceeded" });
    expect(msg).toMatch(/couldn't send the confirmation email/);
    expect(toSafeErrorMessage({ message: "Request rate limit reached" })).toBe(
      "Too many requests. Please wait a moment and try again."
    );
  });
});
