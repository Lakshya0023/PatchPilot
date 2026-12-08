import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { resolveAuthContext } from "@/lib/auth/context";
import {
  checkRateLimit,
  getRateLimitHeaders,
  type RateLimitConfig,
} from "@/lib/security/rate-limit";
import type { AppRole, AuthContext } from "@/types/database";

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}

export function enforceApiRateLimit(
  request: NextRequest,
  bucket: string,
  config: RateLimitConfig,
  subjectId?: string
): { response: NextResponse | null; headers: Record<string, string> } {
  const ip = getClientIp(request);
  const key = subjectId ? `${bucket}:${subjectId}:${ip}` : `${bucket}:${ip}`;
  const result = checkRateLimit(key, config);
  const headers = getRateLimitHeaders(result);

  if (!result.allowed) {
    return {
      headers,
      response: NextResponse.json(
        {
          error: "Too many requests. Please wait before trying again.",
          retryAfterSeconds: result.retryAfterSeconds,
        },
        { status: 429, headers }
      ),
    };
  }

  return { response: null, headers };
}

export async function requireApiAuth(allowedRoles?: readonly AppRole[]): Promise<
  | {
      ok: true;
      supabase: SupabaseClient;
      auth: AuthContext;
    }
  | {
      ok: false;
      response: NextResponse;
    }
> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Supabase environment is not configured." },
        { status: 503 }
      ),
    };
  }

  const supabase = await createClient();
  const auth = await resolveAuthContext(supabase);

  if (!auth) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(auth.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Insufficient permissions for this operation." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, supabase, auth };
}

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}
