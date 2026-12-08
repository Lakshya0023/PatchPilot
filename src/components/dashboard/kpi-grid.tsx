import {
  AlertOctagon,
  CheckCircle2,
  Flame,
  FolderGit2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { DashboardMetrics } from "@/types/database";
import { TiltCard } from "@/components/ui/tilt-card";
import { cn } from "@/lib/utils";

interface KpiGridProps {
  metrics: DashboardMetrics;
}

export function KpiGrid({ metrics }: KpiGridProps) {
  const cards = [
    {
      label: "Total Projects",
      value: metrics.totalProjects,
      subtext: "Tracked SDLC assets",
      icon: FolderGit2,
      accent: "text-ink bg-hover",
      orb: "bg-transparent",
    },
    {
      label: "Total Vulnerabilities",
      value: metrics.totalVulnerabilities,
      subtext: `Mean CVSS ${metrics.meanCvssScore.toFixed(1)}`,
      icon: ShieldAlert,
      accent: "text-ink bg-hover",
      orb: "bg-transparent",
    },
    {
      label: "Critical Findings",
      value: metrics.criticalVulnerabilities,
      subtext: "CVSS 9.0 – 10.0",
      icon: AlertOctagon,
      accent: "text-accent bg-hover",
      orb: "bg-transparent",
    },
    {
      label: "High Severity",
      value: metrics.highVulnerabilities,
      subtext: "CVSS 7.0 – 8.9",
      icon: Flame,
      accent: "text-ink bg-hover",
      orb: "bg-transparent",
    },
    {
      label: "Open Backlog",
      value: metrics.openVulnerabilities,
      subtext: "Open / In Progress / Review",
      icon: ShieldCheck,
      accent: "text-ink bg-hover",
      orb: "bg-transparent",
    },
    {
      label: "Resolved",
      value: metrics.resolvedVulnerabilities,
      subtext:
        metrics.totalVulnerabilities > 0
          ? `${Math.round(
              (metrics.resolvedVulnerabilities / metrics.totalVulnerabilities) *
                100
            )}% remediation rate`
          : "No findings yet",
      icon: CheckCircle2,
      accent: "text-ink bg-hover",
      orb: "bg-transparent",
    },
  ];

  return (
    <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((item) => (
        <TiltCard
          key={item.label}
          className="glass glass-rim overflow-hidden rounded-3xl p-5"
        >
          {/* decorative corner layer (glow removed in the monochrome theme) */}
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl",
              item.orb
            )}
          />
          <div className="relative flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-ink">
              {item.label}
            </span>
            <div
              className={cn(
                "chip-3d flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl",
                item.accent
              )}
            >
              <item.icon className="h-4 w-4" />
            </div>
          </div>
          <div className="text-gradient relative mt-3 text-[32px] font-semibold leading-none tracking-tight tabular-nums">
            {item.value}
          </div>
          <p className="relative mt-2 text-[11px] text-muted">
            {item.subtext}
          </p>
        </TiltCard>
      ))}
    </div>
  );
}
