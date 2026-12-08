"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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

interface DashboardChartsProps {
  metrics: DashboardMetrics;
}

const TOOLTIP_STYLE = {
  backgroundColor: "var(--pp-canvas)",
  border: "1px solid var(--pp-line)",
  borderRadius: "14px",
  boxShadow: "var(--pp-shadow-overlay)",
  padding: "8px 12px",
  fontSize: "12px",
  color: "var(--pp-ink)",
};

const emptySubscribe = () => () => {};

export function DashboardCharts({ metrics }: DashboardChartsProps) {
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Vulnerability Discovery vs Resolution Trend */}
      <Card className="lg:col-span-7">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>Vulnerability Velocity (14 Days)</CardTitle>
              <CardDescription className="mt-1">
                Discovered findings vs. verified remediations over the last 14 days
              </CardDescription>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--pp-chart-critical)]" />
                Discovered
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--pp-chart-info)]" />
                Resolved
              </span>
            </div>
          </div>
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
                  <defs>
                    <linearGradient id="gradDiscovered" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--pp-chart-critical)" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="var(--pp-chart-critical)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradResolved" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--pp-chart-info)" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="var(--pp-chart-info)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--pp-line)" />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "var(--pp-muted)", fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "var(--pp-muted)", fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Area
                    type="monotone"
                    dataKey="discovered"
                    name="Discovered"
                    stroke="var(--pp-chart-critical)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gradDiscovered)"
                  />
                  <Area
                    type="monotone"
                    dataKey="resolved"
                    name="Resolved"
                    stroke="var(--pp-chart-info)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gradResolved)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Severity Risk Distribution */}
      <Card className="lg:col-span-5">
        <CardHeader className="pb-2">
          <CardTitle>Severity Risk Distribution</CardTitle>
          <CardDescription className="mt-1">
            Breakdown of tracked vulnerabilities across CVSS qualitative bands
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[260px] w-full">
            {!mounted ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={metrics.severityDistribution}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--pp-line)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "var(--pp-muted)", fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "var(--pp-muted)", fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--pp-hover)" }}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Bar dataKey="count" name="Findings" radius={[6, 6, 0, 0]}>
                    {metrics.severityDistribution.map((entry) => (
                      <Cell
                        key={entry.severity}
                        fill={SEVERITY_META[entry.severity].color}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
