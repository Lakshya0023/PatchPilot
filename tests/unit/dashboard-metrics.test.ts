import { describe, expect, it } from "vitest";
import { computeDashboardMetrics } from "@/lib/data/dashboard";

describe("Dashboard metrics database aggregation", () => {
  it("computes accurate counts, mean CVSS, and project risk breakdown", () => {
    const projects = [
      { id: "p1", name: "Payments API" },
      { id: "p2", name: "Auth Gateway" },
    ];

    const todayIso = new Date().toISOString();

    const vulnerabilities = [
      {
        id: "v1",
        project_id: "p1",
        severity: "critical" as const,
        status: "open" as const,
        cvss_score: 9.8,
        discovered_at: todayIso,
        resolved_at: null,
      },
      {
        id: "v2",
        project_id: "p1",
        severity: "high" as const,
        status: "in_progress" as const,
        cvss_score: 8.2,
        discovered_at: todayIso,
        resolved_at: null,
      },
      {
        id: "v3",
        project_id: "p2",
        severity: "medium" as const,
        status: "resolved" as const,
        cvss_score: 5.4,
        discovered_at: todayIso,
        resolved_at: todayIso,
      },
    ];

    const metrics = computeDashboardMetrics(projects, vulnerabilities);
    expect(metrics.totalProjects).toBe(2);
    expect(metrics.totalVulnerabilities).toBe(3);
    expect(metrics.criticalVulnerabilities).toBe(1);
    expect(metrics.highVulnerabilities).toBe(1);
    expect(metrics.openVulnerabilities).toBe(2);
    expect(metrics.resolvedVulnerabilities).toBe(1);
    expect(metrics.meanCvssScore).toBe(7.8);
    expect(metrics.projectRiskOverview[0].projectName).toBe("Payments API");
    expect(metrics.projectRiskOverview[0].critical).toBe(1);
  });
});
