import type { SupabaseClient } from "@supabase/supabase-js";
import { canViewAuditLogs } from "@/lib/security/rbac";
import type {
  AppRole,
  AuditLog,
  DashboardMetrics,
  ProjectWithDetails,
  Vulnerability,
  VulnerabilitySeverity,
} from "@/types/database";

const SEVERITY_ORDER: VulnerabilitySeverity[] = [
  "critical",
  "high",
  "medium",
  "low",
  "informational",
];

const SEVERITY_LABEL_MAP: Record<VulnerabilitySeverity, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  informational: "Info",
};

const OPEN_STATUSES = new Set(["open", "in_progress", "in_review"]);

export function computeDashboardMetrics(
  projects: Array<{ id: string; name: string }>,
  vulnerabilities: Array<
    Pick<
      Vulnerability,
      "id" | "project_id" | "severity" | "status" | "cvss_score" | "discovered_at" | "resolved_at"
    >
  >
): DashboardMetrics {
  let criticalCount = 0;
  let highCount = 0;
  let openCount = 0;
  let resolvedCount = 0;
  let cvssSum = 0;

  const severityCounts = new Map<VulnerabilitySeverity, number>(
    SEVERITY_ORDER.map((s) => [s, 0])
  );
  const statusCounts = new Map<string, number>();

  const projectRiskMap = new Map<
    string,
    {
      projectId: string;
      projectName: string;
      critical: number;
      high: number;
      medium: number;
      low: number;
      resolved: number;
      openTotal: number;
    }
  >();

  for (const p of projects) {
    projectRiskMap.set(p.id, {
      projectId: p.id,
      projectName: p.name,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      resolved: 0,
      openTotal: 0,
    });
  }

  // Build 14-day bucket keys for clean trend visualization
  const dayBuckets = new Map<string, { discovered: number; resolved: number }>();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    dayBuckets.set(key, { discovered: 0, resolved: 0 });
  }

  for (const v of vulnerabilities) {
    const score = Number(v.cvss_score) || 0;
    cvssSum += score;

    if (v.severity === "critical") criticalCount += 1;
    if (v.severity === "high") highCount += 1;
    if (OPEN_STATUSES.has(v.status)) openCount += 1;
    if (v.status === "resolved") resolvedCount += 1;

    severityCounts.set(v.severity, (severityCounts.get(v.severity) ?? 0) + 1);
    statusCounts.set(v.status, (statusCounts.get(v.status) ?? 0) + 1);

    const projEntry = projectRiskMap.get(v.project_id);
    if (projEntry) {
      if (v.status === "resolved") {
        projEntry.resolved += 1;
      } else if (OPEN_STATUSES.has(v.status)) {
        projEntry.openTotal += 1;
        if (v.severity === "critical") projEntry.critical += 1;
        else if (v.severity === "high") projEntry.high += 1;
        else if (v.severity === "medium") projEntry.medium += 1;
        else if (v.severity === "low") projEntry.low += 1;
      }
    }

    if (v.discovered_at) {
      const discKey = new Date(v.discovered_at).toISOString().slice(0, 10);
      const bucket = dayBuckets.get(discKey);
      if (bucket) bucket.discovered += 1;
    }

    if (v.resolved_at) {
      const resKey = new Date(v.resolved_at).toISOString().slice(0, 10);
      const bucket = dayBuckets.get(resKey);
      if (bucket) bucket.resolved += 1;
    }
  }

  const trendSeries = Array.from(dayBuckets.entries()).map(([isoDay, counts]) => {
    const dt = new Date(`${isoDay}T00:00:00Z`);
    const label = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(dt);
    return {
      date: label,
      discovered: counts.discovered,
      resolved: counts.resolved,
    };
  });

  const severityDistribution = SEVERITY_ORDER.map((sev) => ({
    severity: sev,
    label: SEVERITY_LABEL_MAP[sev],
    count: severityCounts.get(sev) ?? 0,
  }));

  const statusLabels: Array<[string, string]> = [
    ["open", "Open"],
    ["in_progress", "In Progress"],
    ["in_review", "In Review"],
    ["resolved", "Resolved"],
    ["accepted_risk", "Accepted Risk"],
    ["false_positive", "False Positive"],
  ];

  const statusDistribution = statusLabels.map(([key, label]) => ({
    status: label,
    count: statusCounts.get(key) ?? 0,
  }));

  return {
    totalProjects: projects.length,
    totalVulnerabilities: vulnerabilities.length,
    criticalVulnerabilities: criticalCount,
    highVulnerabilities: highCount,
    openVulnerabilities: openCount,
    resolvedVulnerabilities: resolvedCount,
    meanCvssScore:
      vulnerabilities.length > 0
        ? Math.round((cvssSum / vulnerabilities.length) * 10) / 10
        : 0,
    severityDistribution,
    statusDistribution,
    trendSeries,
    projectRiskOverview: Array.from(projectRiskMap.values())
      .sort((a, b) => b.critical * 10 + b.high * 5 + b.openTotal - (a.critical * 10 + a.high * 5 + a.openTotal))
      .slice(0, 8),
  };
}

export async function fetchDashboardData(
  supabase: SupabaseClient,
  organizationId: string,
  role: AppRole
): Promise<{
  metrics: DashboardMetrics;
  recentProjects: ProjectWithDetails[];
  recentAuditLogs: AuditLog[];
  canSeeAuditLogs: boolean;
}> {
  const canAudit = canViewAuditLogs(role);

  const [projectsRes, vulnsRes, auditRes] = await Promise.all([
    supabase
      .from("projects")
      .select("*, owner:profiles!projects_owner_id_fkey(id, full_name, email)")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false }),
    supabase
      .from("vulnerabilities")
      .select("id, project_id, severity, status, cvss_score, discovered_at, resolved_at")
      .eq("organization_id", organizationId),
    canAudit
      ? supabase
          .from("audit_logs")
          .select("*")
          .eq("organization_id", organizationId)
          .order("created_at", { ascending: false })
          .limit(8)
      : Promise.resolve({ data: [] as AuditLog[], error: null }),
  ]);

  const projects = (projectsRes.data ?? []) as Array<
    ProjectWithDetails & {
      owner:
        | { id: string; full_name: string; email: string }
        | Array<{ id: string; full_name: string; email: string }>
        | null;
    }
  >;
  const vulnerabilities = (vulnsRes.data ?? []) as Array<
    Pick<
      Vulnerability,
      "id" | "project_id" | "severity" | "status" | "cvss_score" | "discovered_at" | "resolved_at"
    >
  >;

  const metrics = computeDashboardMetrics(projects, vulnerabilities);

  const countsByProject = new Map<
    string,
    { total: number; critical: number; high: number; open: number; resolved: number }
  >();
  for (const v of vulnerabilities) {
    const c = countsByProject.get(v.project_id) ?? {
      total: 0,
      critical: 0,
      high: 0,
      open: 0,
      resolved: 0,
    };
    c.total += 1;
    if (v.severity === "critical") c.critical += 1;
    if (v.severity === "high") c.high += 1;
    if (v.status === "resolved") c.resolved += 1;
    if (OPEN_STATUSES.has(v.status)) c.open += 1;
    countsByProject.set(v.project_id, c);
  }

  const recentProjects: ProjectWithDetails[] = projects.slice(0, 5).map((p) => ({
    ...p,
    owner: Array.isArray(p.owner) ? (p.owner[0] ?? null) : p.owner,
    vulnerability_counts: countsByProject.get(p.id) ?? {
      total: 0,
      critical: 0,
      high: 0,
      open: 0,
      resolved: 0,
    },
  }));

  return {
    metrics,
    recentProjects,
    recentAuditLogs: (auditRes.data ?? []) as AuditLog[],
    canSeeAuditLogs: canAudit,
  };
}
