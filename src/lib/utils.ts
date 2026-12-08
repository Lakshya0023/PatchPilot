import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import {
  Check,
  Circle,
  CircleAlert,
  Info,
  OctagonAlert,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type {
  AppRole,
  ProjectEnvironment,
  ProjectStatus,
  VulnerabilitySeverity,
  VulnerabilityStatus,
} from "@/types/database";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "project";
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatRelativeTime(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  const diffSeconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSeconds < 60) return "just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatDate(d);
}

/**
 * Severity is shown in grayscale, so every badge pairs its shade with a text label
 * and a distinct icon: severity never depends on colour alone.
 */
export const SEVERITY_META: Record<
  VulnerabilitySeverity,
  { label: string; badgeClass: string; dotClass: string; color: string; icon: LucideIcon }
> = {
  critical: {
    label: "Critical",
    badgeClass: "bg-sev-critical text-sev-critical-fg border border-sev-critical",
    dotClass: "bg-sev-critical",
    color: "var(--pp-chart-critical)",
    icon: OctagonAlert,
  },
  high: {
    label: "High",
    badgeClass: "bg-sev-high text-sev-high-fg border border-sev-high",
    dotClass: "bg-sev-high",
    color: "var(--pp-chart-high)",
    icon: TriangleAlert,
  },
  medium: {
    label: "Medium",
    badgeClass: "bg-sev-medium text-sev-medium-fg border border-sev-medium",
    dotClass: "bg-sev-medium",
    color: "var(--pp-chart-medium)",
    icon: CircleAlert,
  },
  low: {
    label: "Low",
    badgeClass: "bg-sev-low text-sev-low-fg border border-sev-low-border",
    dotClass: "bg-sev-low-border",
    color: "var(--pp-chart-low)",
    icon: Info,
  },
  informational: {
    label: "Info",
    badgeClass: "bg-sev-low text-sev-low-fg border border-sev-low-border",
    dotClass: "bg-sev-low-border",
    color: "var(--pp-chart-info)",
    icon: Circle,
  },
};

export const VULNERABILITY_STATUS_META: Record<
  VulnerabilityStatus,
  { label: string; badgeClass: string; icon?: LucideIcon }
> = {
  open: {
    label: "Open",
    badgeClass: "bg-canvas text-ink border border-ink",
  },
  in_progress: {
    label: "In Progress",
    badgeClass: "bg-hover text-ink border border-line",
  },
  in_review: {
    label: "In Review",
    badgeClass: "bg-hover text-ink border border-line",
  },
  resolved: {
    label: "Resolved",
    badgeClass: "bg-canvas text-ink border border-line",
    icon: Check,
  },
  accepted_risk: {
    label: "Accepted Risk",
    badgeClass: "bg-canvas text-ink border border-line",
  },
  false_positive: {
    label: "False Positive",
    badgeClass: "bg-canvas text-muted border border-line",
  },
};

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; badgeClass: string }
> = {
  active: {
    label: "Active",
    badgeClass:
      "bg-hover text-ink border border-ink",
  },
  in_review: {
    label: "In Review",
    badgeClass: "bg-hover text-ink border border-ink",
  },
  on_hold: {
    label: "On Hold",
    badgeClass: "bg-hover text-ink border border-line",
  },
  archived: {
    label: "Archived",
    badgeClass: "bg-hover text-muted border border-line",
  },
};

export const ENVIRONMENT_META: Record<
  ProjectEnvironment,
  { label: string; badgeClass: string }
> = {
  production: {
    label: "Production",
    badgeClass: "bg-hover text-ink border border-line",
  },
  staging: {
    label: "Staging",
    badgeClass: "bg-hover text-ink border border-line",
  },
  development: {
    label: "Development",
    badgeClass: "bg-hover text-ink border border-line",
  },
  internal: {
    label: "Internal",
    badgeClass: "bg-hover text-ink border border-ink",
  },
};

export const ROLE_BADGE_META: Record<
  AppRole,
  { label: string; badgeClass: string }
> = {
  admin: {
    label: "Admin",
    badgeClass: "bg-hover text-ink border border-ink",
  },
  security_analyst: {
    label: "Security Analyst",
    badgeClass: "bg-hover text-ink border border-line",
  },
  developer: {
    label: "Developer",
    badgeClass: "bg-hover text-ink border border-line",
  },
};
