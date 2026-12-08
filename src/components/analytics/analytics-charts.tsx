"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardMetrics } from "@/types/database";
import { SEVERITY_META } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface AnalyticsChartsProps {
  metrics: DashboardMetrics;
}

const TOOLTIP_STYLE = {
  backgroundColor: "rgba(15,23,42,0.72)",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "14px",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12), 0 16px 40px -10px rgba(0,0,0,0.7)",
  padding: "8px 12px",
  fontSize: "12px",
  color: "#f5f1ea",
};

const emptySubscribe = () => () => {};

export function AnalyticsCharts({ metrics }: AnalyticsChartsProps) {
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const openVsResolved = [
    { name: "Open Backlog", count: metrics.openVulnerabilities, fill: "#f43f5e" },
    { name: "Resolved", count: metrics.resolvedVulnerabilities, fill: "#10b981" },
  ];

  const nonZeroSeverities = metrics.severityDistribution.filter(
    (item) => item.count > 0
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Severity Distribution Donut */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Severity Distribution</CardTitle>
            <CardDescription>
              Proportional breakdown by CVSS qualitative rating
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[270px] w-full">
              {!mounted ? (
                <Skeleton className="h-full w-full" />
              ) : nonZeroSeverities.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-stone-500">
                  No vulnerability data available yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroSeverities}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={95}
                      paddingAngle={3}
                    >
                      {nonZeroSeverities.map((entry) => (
                        <Cell
                          key={entry.severity}
                          fill={SEVERITY_META[entry.severity].color}
                        />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="mt-2 grid grid-cols-5 gap-2 border-t border-white/[0.08] pt-3 text-center">
              {metrics.severityDistribution.map((item) => (
                <div key={item.severity}>
                  <p
                    className="font-mono text-sm font-semibold"
                    style={{ color: SEVERITY_META[item.severity].color }}
                  >
                    {item.count}
                  </p>
                  <p className="text-[10px] text-stone-400">{item.label}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Open vs Resolved & Status Funnel */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Open vs. Resolved &amp; Workflow States</CardTitle>
            <CardDescription>
              Active remediation posture across vulnerability lifecycle states
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              {openVsResolved.map((item) => (
                <div
                  key={item.name}
                  className="rounded-2xl glass-well p-4"
                >
                  <span className="text-xs text-stone-400">{item.name}</span>
                  <div
                    className="mt-1 font-mono text-2xl font-semibold"
                    style={{ color: item.fill }}
                  >
                    {item.count}
                  </div>
                </div>
              ))}
            </div>

            <div className="h-[205px] w-full">
              {!mounted ? (
                <Skeleton className="h-full w-full" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={metrics.statusDistribution}
                    margin={{ top: 5, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(168,162,158,0.1)"
                    />
                    <XAxis
                      dataKey="status"
                      tick={{ fill: "#a8a29e", fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: "#a8a29e", fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(168,162,158,0.06)" }}
                      contentStyle={TOOLTIP_STYLE}
                    />
                    <Bar
                      dataKey="count"
                      name="Findings"
                      fill="#d4ae72"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Discovery vs Resolution Trend + Project Risk Overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Vulnerability Trends (14-Day Window)</CardTitle>
            <CardDescription>
              Daily discovery vs. resolution velocity from PostgreSQL timestamps
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              {!mounted ? (
                <Skeleton className="h-full w-full" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={metrics.trendSeries}
                    margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(168,162,158,0.1)"
                    />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: "#a8a29e", fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: "#a8a29e", fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Area
                      type="monotone"
                      dataKey="discovered"
                      name="Discovered"
                      stroke="#f43f5e"
                      fill="#f43f5e"
                      fillOpacity={0.18}
                    />
                    <Area
                      type="monotone"
                      dataKey="resolved"
                      name="Resolved"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Project Security Overview</CardTitle>
            <CardDescription>
              Open risk stacked by severity alongside resolved findings per
              project
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              {!mounted ? (
                <Skeleton className="h-full w-full" />
              ) : metrics.projectRiskOverview.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-stone-500">
                  No projects available yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={metrics.projectRiskOverview}
                    margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(168,162,158,0.1)"
                    />
                    <XAxis
                      dataKey="projectName"
                      tick={{ fill: "#a8a29e", fontSize: 10 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: "#a8a29e", fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(168,162,158,0.06)" }}
                      contentStyle={TOOLTIP_STYLE}
                    />
                    <Bar
                      dataKey="critical"
                      stackId="risk"
                      name="Critical"
                      fill="#f43f5e"
                    />
                    <Bar
                      dataKey="high"
                      stackId="risk"
                      name="High"
                      fill="#f97316"
                    />
                    <Bar
                      dataKey="medium"
                      stackId="risk"
                      name="Medium"
                      fill="#f59e0b"
                    />
                    <Bar
                      dataKey="low"
                      stackId="risk"
                      name="Low"
                      fill="#38bdf8"
                    />
                    <Bar
                      dataKey="resolved"
                      name="Resolved"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
