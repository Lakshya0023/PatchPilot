import type { Metadata } from "next";
import { requirePageAuthContext } from "@/lib/auth/context";
import { canViewAuditLogs } from "@/lib/security/rbac";
import { AuditLogsView } from "@/components/audit/audit-logs-view";
import type { AuditLog } from "@/types/database";

export const metadata: Metadata = {
  title: "Audit Logs",
};

export default async function AuditLogsPage() {
  const { supabase, auth } = await requirePageAuthContext();
  const authorized = canViewAuditLogs(auth.role);

  let logs: AuditLog[] = [];
  if (authorized) {
    const { data } = await supabase
      .from("audit_logs")
      .select("*")
      .eq("organization_id", auth.activeOrganization.id)
      .order("created_at", { ascending: false })
      .limit(100);
    logs = (data ?? []) as AuditLog[];
  }

  return (
    <AuditLogsView
      key={auth.activeOrganization.id}
      initialLogs={logs}
      authorized={authorized}
    />
  );
}
