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
      accent: "text-champagne-200 bg-champagne-400/15",
      glow: "rgba(246,231,200,0.45)",
      orb: "bg-champagne-400/25",
    },
    {
      label: "Total Vulnerabilities",
      value: metrics.totalVulnerabilities,
      subtext: `Mean CVSS ${metrics.meanCvssScore.toFixed(1)}`,
      icon: ShieldAlert,
      accent: "text-champagne-200 bg-champagne-500/20",
      glow: "rgba(232,213,176,0.55)",
      orb: "bg-champagne-500/30",
    },
    {
      label: "Critical Findings",
      value: metrics.criticalVulnerabilities,
      subtext: "CVSS 9.0 – 10.0",
      icon: AlertOctagon,
      accent: "text-rose-300 bg-rose-500/15",
      glow: "rgba(244,63,94,0.5)",
      orb: "bg-rose-500/25",
    },
    {
      label: "High Severity",
      value: metrics.highVulnerabilities,
      subtext: "CVSS 7.0 – 8.9",
      icon: Flame,
      accent: "text-orange-300 bg-orange-500/15",
      glow: "rgba(249,115,22,0.5)",
      orb: "bg-orange-500/25",
    },
    {
      label: "Open Backlog",
      value: metrics.openVulnerabilities,
      subtext: "Open / In Progress / Review",
      icon: ShieldCheck,
      accent: "text-amber-300 bg-amber-500/15",
      glow: "rgba(245,158,11,0.45)",
      orb: "bg-amber-400/25",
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
      accent: "text-emerald-300 bg-emerald-500/15",
      glow: "rgba(16,185,129,0.5)",
      orb: "bg-emerald-400/25",
    },
  ];

  return (
    <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((item) => (
        <TiltCard
          key={item.label}
          glow={item.glow}
          className="glass glass-rim overflow-hidden rounded-3xl p-5"
        >
          {/* coloured light pooling in the corner of the glass */}
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl",
              item.orb
            )}
          />
          <div className="relative flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-stone-300">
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
          <p className="relative mt-2 text-[11px] text-stone-400">
            {item.subtext}
          </p>
        </TiltCard>
      ))}
    </div>
  );
}
