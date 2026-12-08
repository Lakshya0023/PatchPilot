import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  FolderGit2,
  Lock,
  Plus,
  Radar,
  ScrollText,
} from "lucide-react";
import { requirePageAuthContext } from "@/lib/auth/context";
import { fetchDashboardData } from "@/lib/data/dashboard";
import {
  canCreateProject,
  canCreateVulnerability,
  canPurgeDemoData,
  canRunScans,
} from "@/lib/security/rbac";
import { DEMO_REPOSITORY_PREFIX } from "@/lib/data/demo";
import {
  cn,
  ENVIRONMENT_META,
  formatRelativeTime,
  PROJECT_STATUS_META,
} from "@/lib/utils";
import { KpiGrid } from "@/components/dashboard/kpi-grid";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { DemoDataNotice } from "@/components/dashboard/demo-data-notice";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SecurityScene } from "@/components/three/security-scene";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const { supabase, auth } = await requirePageAuthContext();
  const { metrics, recentProjects, recentAuditLogs, canSeeAuditLogs } =
    await fetchDashboardData(supabase, auth.activeOrganization.id, auth.role);

  const allowCreateProject = canCreateProject(auth.role);
  const allowCreateVuln = canCreateVulnerability(auth.role);
  const allowScan = canRunScans(auth.role);

  const { count: demoProjectCount } = await supabase
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", auth.activeOrganization.id)
    .like("repository_url", `${DEMO_REPOSITORY_PREFIX}%`);

  return (
    <div className="space-y-6">
      {/* Hero banner with live 3D AI core */}
      <section className="glass glass-rim relative overflow-hidden rounded-[32px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-[12%] h-72 w-72 rounded-full bg-champagne-300/15 blur-3xl"
        />
        <div className="relative grid grid-cols-1 items-center lg:grid-cols-[1fr_minmax(320px,440px)]">
          <div className="p-7 sm:p-9">
            <p className="mb-4 inline-flex items-center gap-2.5 text-[11px] font-medium uppercase tracking-[0.22em] text-champagne-200">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-champagne-300 shadow-[0_0_8px_rgba(246,231,200,0.9)]" />
              Security Command Center
            </p>
            <h1 className="font-display text-gradient text-4xl leading-[1.02] sm:text-6xl">
              Welcome back,{" "}
              <em className="text-gradient-accent">
                {auth.profile.full_name.split(" ")[0] || "there"}
              </em>
            </h1>
            <p className="mt-4 max-w-lg text-[13px] leading-relaxed text-stone-400">
              Live vulnerability posture, remediation velocity, and SDLC audit
              events for{" "}
              <span className="font-medium text-stone-200">
                {auth.activeOrganization.name}
              </span>
              .
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              {allowScan && (
                <Button asChild>
                  <Link href="/scans">
                    <Radar className="h-4 w-4" />
                    Run AI Scan
                  </Link>
                </Button>
              )}
              {allowCreateVuln && (
                <Button asChild variant="outline">
                  <Link href="/vulnerabilities?new=1">
                    <Plus className="h-4 w-4" />
                    Log Vulnerability
                  </Link>
                </Button>
              )}
              {allowCreateProject && (
                <Button asChild variant="outline">
                  <Link href="/projects?new=1">
                    <Plus className="h-4 w-4" />
                    New Project
                  </Link>
                </Button>
              )}
            </div>
          </div>
          <SecurityScene
            variant="compact"
            className="h-64 w-full lg:h-full lg:min-h-[300px]"
          />
        </div>
      </section>

      {(demoProjectCount ?? 0) > 0 && (
        <DemoDataNotice
          count={demoProjectCount ?? 0}
          canPurge={canPurgeDemoData(auth.role)}
        />
      )}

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
                  allowCreateProject
                    ? "Add your first project with its GitHub repository URL, then run an AI scan to detect real vulnerabilities."
                    : "Projects created by Admins or Security Analysts will appear here."
                }
                action={
                  <div className="flex flex-wrap justify-center gap-2">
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
                          <span className="truncate text-sm font-medium text-stone-100">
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
                        <p className="truncate text-xs text-stone-400">
                          {project.description || "No project description"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3 font-mono text-xs">
                        {project.vulnerability_counts.critical > 0 && (
                          <span className="rounded-full bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.25)]">
                            {project.vulnerability_counts.critical} CRIT
                          </span>
                        )}
                        <span className="text-stone-300">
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
                <Lock className="mx-auto h-6 w-6 text-stone-500" />
                <p className="text-xs font-medium text-stone-200">
                  Audit Logs Restricted by RBAC
                </p>
                <p className="text-[11px] leading-relaxed text-stone-400">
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
                    <div className="chip-3d mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-champagne-300">
                      <Activity className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-xs font-medium text-stone-100">
                          {log.action}
                        </span>
                        <span className="shrink-0 text-[10px] text-stone-500">
                          {formatRelativeTime(log.created_at)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-stone-400">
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
