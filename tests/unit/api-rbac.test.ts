import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import type { AppRole } from "@/types/database";
import { resetRateLimitStore } from "@/lib/security/rate-limit";

const mockRequireApiAuth = vi.fn();

vi.mock("@/lib/security/http", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/security/http")>(
      "@/lib/security/http"
    );
  return {
    ...actual,
    requireApiAuth: (...args: unknown[]) => mockRequireApiAuth(...args),
  };
});

import { POST as createProject } from "@/app/api/projects/route";
import { DELETE as deleteProject } from "@/app/api/projects/[id]/route";
import { PATCH as patchVulnerability } from "@/app/api/vulnerabilities/[id]/route";
import { GET as getAuditLogs } from "@/app/api/audit-logs/route";
import { PATCH as patchMemberRole } from "@/app/api/organizations/members/route";

const VALID_ID = "550e8400-e29b-41d4-a716-446655440000";
const OTHER_USER_ID = "660e8400-e29b-41d4-a716-446655440000";

function makeAuthContext(role: AppRole) {
  return {
    user: { id: VALID_ID, email: "tester@patchpilot.dev" },
    profile: {
      id: VALID_ID,
      email: "tester@patchpilot.dev",
      full_name: "Test User",
      avatar_url: null,
      active_organization_id: VALID_ID,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    activeOrganization: {
      id: VALID_ID,
      name: "Test Org",
      slug: "test-org",
      description: "",
      created_by: VALID_ID,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    role,
    memberships: [],
  };
}

function makeSupabaseMock() {
  const chain: Record<string, unknown> = {};
  chain.select = vi.fn(() => chain);
  chain.insert = vi.fn(() => chain);
  chain.update = vi.fn(() => chain);
  chain.delete = vi.fn(() => chain);
  chain.eq = vi.fn(() => chain);
  chain.order = vi.fn(() => chain);
  chain.limit = vi.fn(() => Promise.resolve({ data: [], error: null }));
  chain.maybeSingle = vi.fn(() =>
    Promise.resolve({
      data: {
        id: VALID_ID,
        organization_id: VALID_ID,
        status: "resolved",
        cvss_score: 7.5,
      },
      error: null,
    })
  );
  chain.single = vi.fn(() =>
    Promise.resolve({ data: { id: VALID_ID }, error: null })
  );

  return {
    from: vi.fn(() => chain),
    rpc: vi.fn(() => Promise.resolve({ data: null, error: null })),
  };
}

describe("API Route Handlers RBAC & validation enforcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
  });

  it("blocks unauthenticated requests with 401", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    });

    const req = new NextRequest("http://localhost:3000/api/projects", {
      method: "POST",
      body: JSON.stringify({ name: "API" }),
    });
    const res = await createProject(req);
    expect(res.status).toBe(401);
  });

  it("forbids developers from creating projects (403)", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      supabase: makeSupabaseMock(),
      auth: makeAuthContext("developer"),
    });

    const req = new NextRequest("http://localhost:3000/api/projects", {
      method: "POST",
      body: JSON.stringify({ name: "Unauthorized Project" }),
    });
    const res = await createProject(req);
    expect(res.status).toBe(403);
  });

  it("forbids security analysts from deleting projects (403)", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      supabase: makeSupabaseMock(),
      auth: makeAuthContext("security_analyst"),
    });

    const req = new NextRequest(
      `http://localhost:3000/api/projects/${VALID_ID}`,
      { method: "DELETE" }
    );
    const res = await deleteProject(req, {
      params: Promise.resolve({ id: VALID_ID }),
    });
    expect(res.status).toBe(403);
  });

  it("rejects malformed UUID parameters upfront (400)", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/projects/not-a-uuid",
      { method: "DELETE" }
    );
    const res = await deleteProject(req, {
      params: Promise.resolve({ id: "not-a-uuid" }),
    });
    expect(res.status).toBe(400);
  });

  it("forbids developers from tampering with vulnerability severity or CVSS (403)", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      supabase: makeSupabaseMock(),
      auth: makeAuthContext("developer"),
    });

    const req = new NextRequest(
      `http://localhost:3000/api/vulnerabilities/${VALID_ID}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          status: "resolved",
          severity: "informational",
          cvss_score: 0.0,
        }),
      }
    );
    const res = await patchVulnerability(req, {
      params: Promise.resolve({ id: VALID_ID }),
    });
    expect(res.status).toBe(403);
  });

  it("allows developers to update remediation status and notes (200)", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      supabase: makeSupabaseMock(),
      auth: makeAuthContext("developer"),
    });

    const req = new NextRequest(
      `http://localhost:3000/api/vulnerabilities/${VALID_ID}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          status: "resolved",
          remediation_notes: "Applied parameterized queries",
        }),
      }
    );
    const res = await patchVulnerability(req, {
      params: Promise.resolve({ id: VALID_ID }),
    });
    expect(res.status).toBe(200);
  });

  it("forbids developers from reading security audit logs (403)", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      supabase: makeSupabaseMock(),
      auth: makeAuthContext("developer"),
    });

    const req = new NextRequest("http://localhost:3000/api/audit-logs");
    const res = await getAuditLogs(req);
    expect(res.status).toBe(403);
  });

  it("prevents admins from modifying their own role (403)", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      supabase: makeSupabaseMock(),
      auth: makeAuthContext("admin"),
    });

    const req = new NextRequest(
      "http://localhost:3000/api/organizations/members",
      {
        method: "PATCH",
        body: JSON.stringify({ userId: VALID_ID, role: "developer" }),
      }
    );
    const res = await patchMemberRole(req);
    expect(res.status).toBe(403);
  });

  it("allows admins to update another member's role (200)", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      supabase: makeSupabaseMock(),
      auth: makeAuthContext("admin"),
    });

    const req = new NextRequest(
      "http://localhost:3000/api/organizations/members",
      {
        method: "PATCH",
        body: JSON.stringify({
          userId: OTHER_USER_ID,
          role: "security_analyst",
        }),
      }
    );
    const res = await patchMemberRole(req);
    expect(res.status).toBe(200);
  });
});
