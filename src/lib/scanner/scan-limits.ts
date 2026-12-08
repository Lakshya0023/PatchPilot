import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Scan limits, counted from the `scans` table rather than server memory.
 *
 * On serverless hosting (e.g. Vercel) many copies of the app run at once and
 * restart often, so an in-memory counter only sees part of a user's traffic.
 * Every scan inserts a row in `scans`, which all copies share, so counting
 * those rows gives one limit per user no matter which server or IP is used.
 */
export const SCAN_LIMIT = {
  /** Most scans one user may start in the window. */
  maxScans: 8,
  windowMs: 10 * 60_000,
  /** One scan at a time per user. */
  maxConcurrent: 1,
  /**
   * A scan still marked "running" after this long is treated as dead (the
   * request has a 300s limit), so a crashed scan can't block the user forever.
   */
  staleRunningMs: 6 * 60_000,
} as const;

export interface RecentScan {
  started_at: string;
  status: string;
}

export type ScanQuotaResult =
  | { allowed: true }
  | { allowed: false; status: 409 | 429; error: string; retryAfterSeconds: number };

/** Pure decision logic, kept separate so it can be unit tested. */
export function evaluateScanQuota(recent: RecentScan[], now: number): ScanQuotaResult {
  const windowStart = now - SCAN_LIMIT.windowMs;
  const inWindow = recent
    .map((s) => ({ ...s, t: Date.parse(s.started_at) }))
    .filter((s) => Number.isFinite(s.t) && s.t > windowStart)
    .sort((a, b) => a.t - b.t);

  const running = inWindow.filter(
    (s) => s.status === "running" && s.t > now - SCAN_LIMIT.staleRunningMs
  );
  if (running.length >= SCAN_LIMIT.maxConcurrent) {
    const freesAt = running[0].t + SCAN_LIMIT.staleRunningMs;
    return {
      allowed: false,
      status: 409,
      error: "You already have a scan running. Wait for it to finish before starting another.",
      retryAfterSeconds: Math.max(1, Math.ceil((freesAt - now) / 1000)),
    };
  }

  if (inWindow.length >= SCAN_LIMIT.maxScans) {
    // the oldest scan that has to age out before a slot opens
    const blocking = inWindow[inWindow.length - SCAN_LIMIT.maxScans];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((blocking.t + SCAN_LIMIT.windowMs - now) / 1000)
    );
    const minutes = Math.ceil(retryAfterSeconds / 60);
    return {
      allowed: false,
      status: 429,
      error: `You can run up to ${SCAN_LIMIT.maxScans} scans every ${
        SCAN_LIMIT.windowMs / 60_000
      } minutes. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      retryAfterSeconds,
    };
  }

  return { allowed: true };
}

/**
 * Checks the signed-in user's recent scans in the database.
 * Fails closed: if the check itself fails, the scan is refused.
 */
export async function checkScanQuota(
  supabase: SupabaseClient,
  userId: string,
  now: number = Date.now()
): Promise<ScanQuotaResult> {
  const since = new Date(now - SCAN_LIMIT.windowMs).toISOString();
  const { data, error } = await supabase
    .from("scans")
    .select("started_at, status")
    .eq("started_by", userId)
    .gte("started_at", since)
    .order("started_at", { ascending: false })
    .limit(50);

  if (error) {
    // Table not created yet: let the scan run so it can show the migration hint.
    if (error.code === "42P01" || error.code === "PGRST205") return { allowed: true };
    console.error("[SCAN] quota check failed", error.code);
    return {
      allowed: false,
      status: 429,
      error: "Could not check your scan limit right now. Please try again in a moment.",
      retryAfterSeconds: 30,
    };
  }

  return evaluateScanQuota((data ?? []) as RecentScan[], now);
}
