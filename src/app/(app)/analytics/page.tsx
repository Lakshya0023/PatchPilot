import type { Metadata } from "next";
import { requirePageAuthContext } from "@/lib/auth/context";
import { fetchDashboardData } from "@/lib/data/dashboard";
import { AnalyticsCharts } from "@/components/analytics/analytics-charts";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Risk Analytics",
};

export default async function AnalyticsPage() {
  const { supabase, auth } = await requirePageAuthContext();
  const { metrics } = await fetchDashboardData(
    supabase,
    auth.activeOrganization.id,
    auth.role
  );

  const remediationRate =
    metrics.totalVulnerabilities > 0
      ? Math.round(
          (metrics.resolvedVulnerabilities / metrics.totalVulnerabilities) * 100
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-gradient text-3xl font-semibold tracking-tight">
            Risk Analytics
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Live vulnerability distribution, remediation throughput, and
            per-application exposure for{" "}
            <span className="font-medium text-slate-200">
              {auth.activeOrganization.name}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Card className="px-4 py-2">
            <CardContent className="p-0 flex items-center gap-4 text-xs">
              <div>
                <span className="text-slate-400">Mean CVSS</span>
                <p className="font-mono text-sm font-semibold text-sky-300">
                  {metrics.meanCvssScore.toFixed(1)}
                </p>
              </div>
              <div className="h-6 w-px bg-white/10" />
              <div>
                <span className="text-slate-400">Remediation Rate</span>
                <p className="font-mono text-sm font-semibold text-emerald-400">
                  {remediationRate}%
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <AnalyticsCharts metrics={metrics} />
    </div>
  );
}
