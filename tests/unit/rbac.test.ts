import { describe, expect, it } from "vitest";
import {
  canCreateProject,
  canCreateVulnerability,
  canDeleteProject,
  canDeleteVulnerability,
  canEditFullVulnerability,
  canManageMembers,
  canRemediateVulnerability,
  canSeedDemoData,
  canUpdateProject,
  canViewAuditLogs,
} from "@/lib/security/rbac";

describe("RBAC least-privilege permissions matrix", () => {
  it("grants full workspace permissions to admin", () => {
    expect(canCreateProject("admin")).toBe(true);
    expect(canUpdateProject("admin")).toBe(true);
    expect(canDeleteProject("admin")).toBe(true);
    expect(canCreateVulnerability("admin")).toBe(true);
    expect(canEditFullVulnerability("admin")).toBe(true);
    expect(canDeleteVulnerability("admin")).toBe(true);
    expect(canViewAuditLogs("admin")).toBe(true);
    expect(canManageMembers("admin")).toBe(true);
    expect(canSeedDemoData("admin")).toBe(true);
  });

  it("grants project/vuln triage and audit read to security_analyst without admin org controls", () => {
    expect(canCreateProject("security_analyst")).toBe(true);
    expect(canUpdateProject("security_analyst")).toBe(true);
    expect(canDeleteProject("security_analyst")).toBe(false);
    expect(canCreateVulnerability("security_analyst")).toBe(true);
    expect(canEditFullVulnerability("security_analyst")).toBe(true);
    expect(canDeleteVulnerability("security_analyst")).toBe(true);
    expect(canViewAuditLogs("security_analyst")).toBe(true);
    expect(canManageMembers("security_analyst")).toBe(false);
    expect(canSeedDemoData("security_analyst")).toBe(false);
  });

  it("restricts developer strictly to remediation updates", () => {
    expect(canCreateProject("developer")).toBe(false);
    expect(canUpdateProject("developer")).toBe(false);
    expect(canDeleteProject("developer")).toBe(false);
    expect(canCreateVulnerability("developer")).toBe(false);
    expect(canEditFullVulnerability("developer")).toBe(false);
    expect(canRemediateVulnerability("developer")).toBe(true);
    expect(canDeleteVulnerability("developer")).toBe(false);
    expect(canViewAuditLogs("developer")).toBe(false);
    expect(canManageMembers("developer")).toBe(false);
  });
});
