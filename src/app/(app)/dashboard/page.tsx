import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  FolderGit2,
  Lock,
  Plus,
  ScrollText,
} from "lucide-react";
import { requirePageAuthContext } from "@/lib/auth/context";
import { fetchDashboardData } from "@/lib/data/dashboard";
import {
  canCreateProject,
  canCreateVulnerability,
  canSeedDemoData,
} from "@/lib/security/rbac";
import {
  cn,
  ENVIRONMENT_META,
  formatRelativeTime,
  PROJECT_STATUS_META,
} from "@/lib/utils";
import { KpiGrid } from "@/components/dashboard/kpi-grid";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { SeedDemoButton } from "@/components/dashboard/seed-demo-button";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const { supabase, auth } = await requirePageAuthContext();
  const { metrics, recentProjects, recentAuditLogs, canSeeAuditLogs } =
    await fetchDashboardData(supabase, auth.activeOrganization.id, auth.role);

  const allowCreateProject = canCreateProject(auth.role);
  const allowCreateVuln = canCreateVulnerability(auth.role);
  const allowSeed = canSeedDemoData(auth.role);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-sky-200 backdrop-blur-md">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,0.9)]" />
            Security Command Center
          </p>
          <h1 className="text-gradient text-3xl font-semibold tracking-tight sm:text-4xl">
            Welcome back, {auth.profile.full_name.split(" ")[0] || "there"}
          </h1>
          <p className="mt-2 text-[13px] text-slate-400">
            Live vulnerability posture, remediation velocity, and SDLC audit
            events for{" "}
            <span className="font-medium text-slate-200">
              {auth.activeOrganization.name}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {metrics.totalProjects === 0 && allowSeed && <SeedDemoButton />}
          {allowCreateProject && (
            <Button asChild variant="outline" size="sm">
              <Link href="/projects?new=1">
                <Plus className="h-3.5 w-3.5" />
                New Project
              </Link>
            </Button>
          )}
          {allowCreateVuln && (
            <Button asChild size="sm">
              <Link href="/vulnerabilities?new=1">
                <Plus className="h-3.5 w-3.5" />
                Log Vulnerability
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* KPI Metrics */}
      <KpiGrid metrics={metrics} />

      {/* Charts */}
      <DashboardCharts metrics={metrics} />

      {/* Recent Projects & Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Projects */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>Recent Projects</CardTitle>
              <CardDescription className="mt-1">
                Tracked applications and live open/critical exposure
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/projects">
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentProjects.length === 0 ? (
              <EmptyState
                icon={FolderGit2}
                title="No projects registered yet"
                description={
                  allowSeed
                    ? "Create your first application project or load the realistic demonstration dataset into PostgreSQL."
                    : "Projects created by Admins or Security Analysts will appear here."
                }
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    {allowSeed && <SeedDemoButton />}
                    {allowCreateProject && (
                      <Button asChild size="sm">
                        <Link href="/projects?new=1">Create Project</Link>
                      </Button>
                    )}
                  </div>
                }
              />
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {recentProjects.map((project) => {
                  const statusMeta = PROJECT_STATUS_META[project.status];
                  const envMeta = ENVIRONMENT_META[project.environment];
                  return (
                    <Link
                      key={project.id}
                      href={`/vulnerabilities?projectId=${project.id}`}
                      className="flex flex-col gap-2 py-3.5 transition-all duration-300 hover:bg-white/[0.05] hover:translate-x-1 rounded-2xl px-3 -mx-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-medium text-slate-100">
                            {project.name}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-medium",
                              envMeta.badgeClass
                            )}
                          >
                            {envMeta.label}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-medium",
                              statusMeta.badgeClass
                            )}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="truncate text-xs text-slate-400">
                          {project.description || "No project description"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3 font-mono text-xs">
                        {project.vulnerability_counts.critical > 0 && (
                          <span className="rounded-full bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.25)]">
                            {project.vulnerability_counts.critical} CRIT
                          </span>
                        )}
                        <span className="text-slate-300">
                          {project.vulnerability_counts.open} open
                        </span>
                        <span className="text-emerald-400">
                          {project.vulnerability_counts.resolved} fixed
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>Recent Security Activity</CardTitle>
              <CardDescription className="mt-1">
                Immutable database-recorded workspace audit trail
              </CardDescription>
            </div>
            {canSeeAuditLogs && (
              <Button asChild variant="ghost" size="sm">
                <Link href="/audit-logs">
                  Audit Log
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {!canSeeAuditLogs ? (
              <div className="rounded-2xl glass-well p-6 text-center space-y-2">
                <Lock className="mx-auto h-6 w-6 text-slate-500" />
                <p className="text-xs font-medium text-slate-200">
                  Audit Logs Restricted by RBAC
                </p>
                <p className="text-[11px] leading-relaxed text-slate-400">
                  Under least-privilege access control, organization audit logs
                  are accessible only to Admins and Security Analysts.
                </p>
              </div>
            ) : recentAuditLogs.length === 0 ? (
              <EmptyState
                icon={ScrollText}
                title="No activity logged yet"
                description="Creating projects, logging findings, or updating roles automatically records immutable audit entries."
              />
            ) : (
              <div className="space-y-3">
                {recentAuditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start gap-3 rounded-2xl glass-well p-3 transition-colors hover:bg-white/[0.05]"
                  >
                    <div className="chip-3d mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sky-300">
                      <Activity className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-xs font-medium text-slate-100">
                          {log.action}
                        </span>
                        <span className="shrink-0 text-[10px] text-slate-500">
                          {formatRelativeTime(log.created_at)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">
                        {log.actor_email ?? "system"} •{" "}
                        <span className="capitalize">{log.resource_type}</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
