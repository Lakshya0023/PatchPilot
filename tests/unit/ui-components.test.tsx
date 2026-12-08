import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { KpiGrid } from "@/components/dashboard/kpi-grid";
import { LoginForm } from "@/components/auth/login-form";
import type { DashboardMetrics } from "@/types/database";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
});

describe("Dashboard and Auth UI components", () => {
  it("renders KpiGrid metrics accurately from provided database aggregate object", () => {
    const metrics: DashboardMetrics = {
      totalProjects: 5,
      totalVulnerabilities: 12,
      criticalVulnerabilities: 2,
      highVulnerabilities: 3,
      openVulnerabilities: 7,
      resolvedVulnerabilities: 4,
      meanCvssScore: 6.4,
      severityDistribution: [],
      statusDistribution: [],
      trendSeries: [],
      projectRiskOverview: [],
    };

    render(<KpiGrid metrics={metrics} />);
    expect(screen.getByText("Total Projects")).toBeDefined();
    expect(screen.getByText("5")).toBeDefined();
    expect(screen.getByText("12")).toBeDefined();
    expect(screen.getByText("4")).toBeDefined();
    expect(screen.getByText("Mean CVSS 6.4")).toBeDefined();
    expect(screen.getByText("33% remediation rate")).toBeDefined();
  });

  it("displays Supabase setup banner when environment is unconfigured", () => {
    render(<LoginForm supabaseConfigured={false} />);
    expect(screen.getByText("Supabase Connection Required")).toBeDefined();
  });

  it("validates invalid email client-side before invoking Supabase", () => {
    render(<LoginForm supabaseConfigured={true} />);
    fireEvent.change(screen.getByLabelText("Work email"), {
      target: { value: "invalid-email" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "short" },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: /Sign in to Command Center/i })
    );
    expect(screen.getByText("Enter a valid email address")).toBeDefined();
    expect(
      screen.getByText("Password must be at least 8 characters")
    ).toBeDefined();
  });
});
