import { describe, expect, it } from "vitest";
import { loginSchema, signupSchema } from "@/lib/validations/auth";
import { createProjectSchema } from "@/lib/validations/project";
import {
  createVulnerabilitySchema,
  developerRemediationSchema,
} from "@/lib/validations/vulnerability";

const SAMPLE_UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("Server Zod validation schemas", () => {
  it("enforces strong password policy on signup", () => {
    const weak = signupSchema.safeParse({
      fullName: "Alice",
      email: "alice@example.com",
      organizationName: "SecOrg",
      password: "weakpassword",
      confirmPassword: "weakpassword",
    });
    expect(weak.success).toBe(false);

    const valid = signupSchema.safeParse({
      fullName: "Alice Security",
      email: "alice@example.com",
      organizationName: "SecOrg",
      password: "StrongPassword123",
      confirmPassword: "StrongPassword123",
    });
    expect(valid.success).toBe(true);
  });

  it("validates login credentials", () => {
    expect(
      loginSchema.safeParse({ email: "bad-email", password: "123" }).success
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: "user@org.io", password: "Password123" })
        .success
    ).toBe(true);
  });

  it("rejects dangerous non-http(s) repository URLs in projects", () => {
    const xssUrl = createProjectSchema.safeParse({
      name: "Core API",
      description: "Test",
      repository_url: "javascript:alert(1)",
    });
    expect(xssUrl.success).toBe(false);

    const validProj = createProjectSchema.safeParse({
      name: "Core API",
      description: "Test service",
      repository_url: "https://github.com/org/core-api",
    });
    expect(validProj.success).toBe(true);
  });

  it("validates vulnerability CVSS, CWE, and vector constraints", () => {
    const invalid = createVulnerabilitySchema.safeParse({
      project_id: SAMPLE_UUID,
      title: "SQLi",
      description: "SQL injection in filter",
      severity: "critical",
      cvss_score: 12.5,
      cwe_id: "BAD",
      affected_component: "api.ts",
    });
    expect(invalid.success).toBe(false);

    const valid = createVulnerabilitySchema.safeParse({
      project_id: SAMPLE_UUID,
      title: "SQL Injection in Filter",
      description: "Unsanitized ORDER BY parameter enables extraction",
      severity: "critical",
      cvss_score: "9.8",
      cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",
      cwe_id: "CWE-89",
      affected_component: "src/export.ts",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.cvss_score).toBe(9.8);
    }
  });

  it("validates developer remediation update schema", () => {
    const res = developerRemediationSchema.safeParse({
      status: "resolved",
      remediation_notes: "Parameterized SQL query in PR #42",
    });
    expect(res.success).toBe(true);
  });
});
