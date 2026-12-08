import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { resolveAuthContext } from "@/lib/auth/context";
import { getClientIp } from "@/lib/security/http";

function sanitizeRedirectPath(rawNext: string | null): string {
  if (!rawNext) return "/dashboard";
  // Prevent open redirects (e.g. //evil.com or https://evil.com)
  if (!rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/dashboard";
  }
  return rawNext;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = sanitizeRedirectPath(searchParams.get("next"));

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/login?setup=missing`);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const auth = await resolveAuthContext(supabase);
      if (auth) {
        await supabase.rpc("log_security_event", {
          p_organization_id: auth.activeOrganization.id,
          p_action: "auth.login",
          p_resource_type: "auth",
          p_resource_id: auth.user.id,
          p_metadata: { method: "callback" },
          p_ip_address: getClientIp(request),
        });
      }
      return NextResponse.redirect(`${origin}${nextPath}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
