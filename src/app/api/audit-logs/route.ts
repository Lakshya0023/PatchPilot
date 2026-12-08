import { NextResponse, type NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/security/http";
import { canViewAuditLogs } from "@/lib/security/rbac";
import { toSafeErrorMessage } from "@/lib/security/errors";

export async function GET(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  if (!canViewAuditLogs(auth.role)) {
    return NextResponse.json(
      { error: "Audit logs are restricted to Admins and Security Analysts." },
      { status: 403 }
    );
  }

  const params = request.nextUrl.searchParams;
  const resourceType = params.get("resourceType")?.trim() ?? "";
  const search = params.get("search")?.trim().toLowerCase() ?? "";

  let query = supabase
    .from("audit_logs")
    .select("*")
    .eq("organization_id", auth.activeOrganization.id)
    .order("created_at", { ascending: false })
    .limit(100);

  if (resourceType && resourceType !== "all") {
    query = query.eq("resource_type", resourceType);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to load audit logs.") },
      { status: 500 }
    );
  }

  const logs = (data ?? []).filter((entry) => {
    if (!search) return true;
    return (
      entry.action.toLowerCase().includes(search) ||
      (entry.actor_email?.toLowerCase().includes(search) ?? false) ||
      entry.resource_type.toLowerCase().includes(search) ||
      JSON.stringify(entry.metadata ?? {}).toLowerCase().includes(search)
    );
  });

  return NextResponse.json({ logs });
}
