import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { enforceApiRateLimit, getClientIp, requireApiAuth } from "@/lib/security/http";

const auditEventSchema = z.object({
  action: z.enum(["auth.login", "auth.logout", "auth.password_reset_requested"]),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: NextRequest) {
  const rateLimit = enforceApiRateLimit(request, "auth-audit", {
    limit: 30,
    windowMs: 60_000,
  });
  if (rateLimit.response) return rateLimit.response;

  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = auditEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Unsupported audit event payload." },
      { status: 400 }
    );
  }

  const { supabase, auth } = authResult;
  const { error } = await supabase.rpc("log_security_event", {
    p_organization_id: auth.activeOrganization.id,
    p_action: parsed.data.action,
    p_resource_type: "auth",
    p_resource_id: auth.user.id,
    p_metadata: parsed.data.metadata ?? {},
    p_ip_address: getClientIp(request),
  });

  if (error) {
    return NextResponse.json(
      { error: "Unable to record audit event." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { ok: true },
    { status: 201, headers: rateLimit.headers }
  );
}
