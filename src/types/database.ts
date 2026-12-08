export type AppRole = "admin" | "security_analyst" | "developer";

export type ProjectStatus = "active" | "in_review" | "on_hold" | "archived";

export type ProjectEnvironment =
  | "production"
  | "staging"
  | "development"
  | "internal";

export type VulnerabilitySeverity =
  | "critical"
  | "high"
  | "medium"
  | "low"
  | "informational";

export type VulnerabilityStatus =
  | "open"
  | "in_progress"
  | "in_review"
  | "resolved"
  | "accepted_risk"
  | "false_positive";

export type VulnerabilitySource = "manual" | "ai_code_review" | "dependency_scan";

export type ScanMode = "repository" | "snippet";

export type ScanStatus = "running" | "completed" | "failed";

export type AuditResourceType =
  | "auth"
  | "organization"
  | "project"
  | "vulnerability"
  | "member";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  active_organization_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrganizationMember {
  id: string;
  organization_id: string;
  user_id: string;
  role: AppRole;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrganizationMemberWithProfile extends OrganizationMember {
  profile: Pick<Profile, "id" | "email" | "full_name" | "avatar_url">;
}

export interface Project {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  description: string;
  status: ProjectStatus;
  environment: ProjectEnvironment;
  repository_url: string | null;
  owner_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectWithDetails extends Project {
  owner: Pick<Profile, "id" | "full_name" | "email"> | null;
  vulnerability_counts: {
    total: number;
    critical: number;
    high: number;
    open: number;
    resolved: number;
  };
}

export interface Vulnerability {
  id: string;
  organization_id: string;
  project_id: string;
  title: string;
  description: string;
  severity: VulnerabilitySeverity;
  cvss_score: number;
  cvss_vector: string | null;
  cwe_id: string | null;
  status: VulnerabilityStatus;
  affected_component: string;
  assigned_to: string | null;
  reported_by: string | null;
  discovered_at: string;
  resolved_at: string | null;
  remediation_notes: string;
  /** Present once migration 202612080001_ai_scans.sql is applied. */
  source?: VulnerabilitySource;
  scan_id?: string | null;
  fingerprint?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Scan {
  id: string;
  organization_id: string;
  project_id: string;
  mode: ScanMode;
  status: ScanStatus;
  target: string;
  commit_sha: string | null;
  files_analyzed: number;
  dependencies_checked: number;
  findings_total: number;
  findings_new: number;
  ai_model: string | null;
  summary: string;
  error_message: string | null;
  started_by: string | null;
  started_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScanWithProject extends Scan {
  project: Pick<Project, "id" | "name"> | null;
}

export interface VulnerabilityWithRelations extends Vulnerability {
  project: Pick<Project, "id" | "name" | "slug" | "environment"> | null;
  assignee: Pick<Profile, "id" | "full_name" | "email"> | null;
  reporter: Pick<Profile, "id" | "full_name" | "email"> | null;
}

export interface AuditLog {
  id: string;
  organization_id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  resource_type: AuditResourceType;
  resource_id: string | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  organization_id: string;
  user_id: string;
  title: string;
  message: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  link: string | null;
  is_read: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserOrganizationMembership {
  organization: Organization;
  role: AppRole;
}

export interface AuthContext {
  user: {
    id: string;
    email: string;
  };
  profile: Profile;
  activeOrganization: Organization;
  role: AppRole;
  memberships: UserOrganizationMembership[];
}

export interface DashboardMetrics {
  totalProjects: number;
  totalVulnerabilities: number;
  criticalVulnerabilities: number;
  highVulnerabilities: number;
  openVulnerabilities: number;
  resolvedVulnerabilities: number;
  meanCvssScore: number;
  severityDistribution: Array<{
    severity: VulnerabilitySeverity;
    label: string;
    count: number;
  }>;
  statusDistribution: Array<{
    status: string;
    count: number;
  }>;
  trendSeries: Array<{
    date: string;
    discovered: number;
    resolved: number;
  }>;
  projectRiskOverview: Array<{
    projectId: string;
    projectName: string;
    critical: number;
    high: number;
    medium: number;
    low: number;
    resolved: number;
    openTotal: number;
  }>;
}
