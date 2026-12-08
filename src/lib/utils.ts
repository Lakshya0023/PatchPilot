import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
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

export const SEVERITY_META: Record<
  VulnerabilitySeverity,
  { label: string; badgeClass: string; dotClass: string; color: string }
> = {
  critical: {
    label: "Critical",
    badgeClass:
      "bg-rose-500/15 text-rose-300 border border-rose-500/30 shadow-[0_0_12px_rgba(244,63,94,0.12)]",
    dotClass: "bg-rose-400",
    color: "#f43f5e",
  },
  high: {
    label: "High",
    badgeClass:
      "bg-orange-500/15 text-orange-300 border border-orange-500/30",
    dotClass: "bg-orange-400",
    color: "#f97316",
  },
  medium: {
    label: "Medium",
    badgeClass: "bg-amber-500/15 text-amber-300 border border-amber-500/30",
    dotClass: "bg-amber-400",
    color: "#f59e0b",
  },
  low: {
    label: "Low",
    badgeClass: "bg-sky-500/15 text-sky-300 border border-sky-500/30",
    dotClass: "bg-sky-400",
    color: "#38bdf8",
  },
  informational: {
    label: "Info",
    badgeClass:
      "bg-slate-500/15 text-slate-300 border border-slate-500/30",
    dotClass: "bg-slate-400",
    color: "#94a3b8",
  },
};

export const VULNERABILITY_STATUS_META: Record<
  VulnerabilityStatus,
  { label: string; badgeClass: string }
> = {
  open: {
    label: "Open",
    badgeClass: "bg-rose-500/10 text-rose-300 border border-rose-500/25",
  },
  in_progress: {
    label: "In Progress",
    badgeClass: "bg-blue-500/15 text-blue-200 border border-blue-400/30",
  },
  in_review: {
    label: "In Review",
    badgeClass: "bg-sky-400/15 text-sky-200 border border-sky-400/30",
  },
  resolved: {
    label: "Resolved",
    badgeClass:
      "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30",
  },
  accepted_risk: {
    label: "Accepted Risk",
    badgeClass: "bg-amber-500/10 text-amber-300 border border-amber-500/25",
  },
  false_positive: {
    label: "False Positive",
    badgeClass: "bg-slate-500/15 text-slate-400 border border-slate-600/40",
  },
};

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; badgeClass: string }
> = {
  active: {
    label: "Active",
    badgeClass:
      "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30",
  },
  in_review: {
    label: "In Review",
    badgeClass: "bg-amber-500/15 text-amber-300 border border-amber-500/30",
  },
  on_hold: {
    label: "On Hold",
    badgeClass: "bg-slate-500/15 text-slate-300 border border-slate-500/30",
  },
  archived: {
    label: "Archived",
    badgeClass: "bg-zinc-500/15 text-zinc-400 border border-zinc-600/30",
  },
};

export const ENVIRONMENT_META: Record<
  ProjectEnvironment,
  { label: string; badgeClass: string }
> = {
  production: {
    label: "Production",
    badgeClass: "bg-sky-500/10 text-sky-300 border border-sky-500/25",
  },
  staging: {
    label: "Staging",
    badgeClass: "bg-blue-500/10 text-blue-200 border border-blue-400/25",
  },
  development: {
    label: "Development",
    badgeClass: "bg-slate-500/10 text-slate-300 border border-slate-500/25",
  },
  internal: {
    label: "Internal",
    badgeClass: "bg-teal-400/10 text-teal-200 border border-teal-400/25",
  },
};

export const ROLE_BADGE_META: Record<
  AppRole,
  { label: string; badgeClass: string }
> = {
  admin: {
    label: "Admin",
    badgeClass: "bg-sky-500/15 text-sky-300 border border-sky-500/30",
  },
  security_analyst: {
    label: "Security Analyst",
    badgeClass: "bg-teal-400/15 text-teal-200 border border-teal-400/30",
  },
  developer: {
    label: "Developer",
    badgeClass: "bg-slate-500/15 text-slate-300 border border-slate-500/30",
  },
};
