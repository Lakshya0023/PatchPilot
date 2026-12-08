import type { AppRole } from "@/types/database";

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Admin",
  security_analyst: "Security Analyst",
  developer: "Developer",
};

export const ROLE_DESCRIPTIONS: Record<AppRole, string> = {
  admin:
    "Full workspace control: projects, vulnerability triage, audit logs, and team role management.",
  security_analyst:
    "Create and manage projects and vulnerabilities, triage findings, and review security audit logs.",
  developer:
    "View organization projects and findings, and update remediation status and remediation notes.",
};

export function hasRole(role: AppRole, allowedRoles: readonly AppRole[]): boolean {
  return allowedRoles.includes(role);
}

export function canCreateProject(role: AppRole): boolean {
  return hasRole(role, ["admin", "security_analyst"]);
}

export function canUpdateProject(role: AppRole): boolean {
  return hasRole(role, ["admin", "security_analyst"]);
}

export function canDeleteProject(role: AppRole): boolean {
  return hasRole(role, ["admin"]);
}

export function canCreateVulnerability(role: AppRole): boolean {
  return hasRole(role, ["admin", "security_analyst"]);
}

export function canEditFullVulnerability(role: AppRole): boolean {
  return hasRole(role, ["admin", "security_analyst"]);
}

export function canRemediateVulnerability(role: AppRole): boolean {
  return hasRole(role, ["admin", "security_analyst", "developer"]);
}

export function canDeleteVulnerability(role: AppRole): boolean {
  return hasRole(role, ["admin", "security_analyst"]);
}

export function canViewAuditLogs(role: AppRole): boolean {
  return hasRole(role, ["admin", "security_analyst"]);
}

export function canManageMembers(role: AppRole): boolean {
  return hasRole(role, ["admin"]);
}

export function canRunScans(role: AppRole): boolean {
  return hasRole(role, ["admin", "security_analyst"]);
}

export function canPurgeDemoData(role: AppRole): boolean {
  return hasRole(role, ["admin"]);
}
