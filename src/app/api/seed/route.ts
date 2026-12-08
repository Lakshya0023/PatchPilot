import { NextResponse, type NextRequest } from "next/server";
import {
  enforceApiRateLimit,
  getClientIp,
  requireApiAuth,
} from "@/lib/security/http";
import { canSeedDemoData } from "@/lib/security/rbac";
import { toSafeErrorMessage } from "@/lib/security/errors";
import type { Project } from "@/types/database";

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

export async function POST(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  if (!canSeedDemoData(auth.role)) {
    return NextResponse.json(
      { error: "Only organization Admins can load demonstration data." },
      { status: 403 }
    );
  }

  const rateLimit = enforceApiRateLimit(
    request,
    "seed-demo",
    { limit: 3, windowMs: 60_000 },
    auth.user.id
  );
  if (rateLimit.response) return rateLimit.response;

  const orgId = auth.activeOrganization.id;
  const { count } = await supabase
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId);

  if ((count ?? 0) > 0) {
    return NextResponse.json(
      { error: "This organization already contains projects." },
      { status: 409 }
    );
  }

  const suffix = Math.random().toString(36).slice(2, 6);
  const projectRows = [
    {
      organization_id: orgId,
      name: "Payments Core API",
      slug: `payments-core-api-${suffix}`,
      description:
        "PCI-DSS scoped payment orchestration service handling tokenization, ledger settlements, and webhook signature verification.",
      status: "active",
      environment: "production",
      repository_url: "https://github.com/patchpilot-demo/payments-core-api",
      owner_id: auth.user.id,
      created_by: auth.user.id,
    },
    {
      organization_id: orgId,
      name: "Identity & SSO Gateway",
      slug: `identity-sso-gateway-${suffix}`,
      description:
        "OAuth 2.1 / OIDC identity broker, MFA challenge engine, and JWT session token rotation gateway.",
      status: "in_review",
      environment: "production",
      repository_url: "https://github.com/patchpilot-demo/identity-sso-gateway",
      owner_id: auth.user.id,
      created_by: auth.user.id,
    },
    {
      organization_id: orgId,
      name: "Customer Portal Web",
      slug: `customer-portal-web-${suffix}`,
      description:
        "Next.js customer self-service console for invoice downloads, team management, and API credential rotation.",
      status: "active",
      environment: "staging",
      repository_url: "https://github.com/patchpilot-demo/customer-portal-web",
      owner_id: auth.user.id,
      created_by: auth.user.id,
    },
    {
      organization_id: orgId,
      name: "Telemetry Ingestion Pipeline",
      slug: `telemetry-ingestion-${suffix}`,
      description:
        "High-throughput webhook and event ingestion workers parsing security logs and SBOM artifacts.",
      status: "on_hold",
      environment: "internal",
      repository_url: "https://github.com/patchpilot-demo/telemetry-ingestion",
      owner_id: auth.user.id,
      created_by: auth.user.id,
    },
  ];

  const { data: createdProjects, error: projError } = await supabase
    .from("projects")
    .insert(projectRows)
    .select("*")
    .returns<Project[]>();

  if (projError || !createdProjects || createdProjects.length < 4) {
    return NextResponse.json(
      { error: toSafeErrorMessage(projError, "Failed to seed demo projects.") },
      { status: 400 }
    );
  }

  const [payments, identity, portal, telemetry] = createdProjects;

  const vulnerabilityRows = [
    {
      organization_id: orgId,
      project_id: payments.id,
      title: "SQL Injection in Settlement Export Filter",
      description:
        "Unsanitized query sorting parameter passed into dynamic ORDER BY clause in settlement reconciliation export endpoint, enabling time-based blind SQL extraction.",
      severity: "critical",
      cvss_score: 9.8,
      cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",
      cwe_id: "CWE-89",
      status: "open",
      affected_component: "src/services/settlement-export.ts",
      assigned_to: auth.user.id,
      reported_by: auth.user.id,
      discovered_at: daysAgoIso(2),
      remediation_notes:
        "Replace dynamic string interpolation with strict allowlisted column mapping and parameterized query builder.",
    },
    {
      organization_id: orgId,
      project_id: identity.id,
      title: "JWT Algorithm Confusion Allowing Unsigned Token Acceptance",
      description:
        "Token verification middleware falls back to accepting symmetric HS256 signatures when kid header is omitted on legacy federation routes.",
      severity: "critical",
      cvss_score: 9.1,
      cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N",
      cwe_id: "CWE-347",
      status: "in_progress",
      affected_component: "src/auth/jwt-verifier.ts",
      assigned_to: auth.user.id,
      reported_by: auth.user.id,
      discovered_at: daysAgoIso(5),
      remediation_notes:
        "Pin allowed algorithms explicitly to RS256/EdDSA and reject missing kid headers.",
    },
    {
      organization_id: orgId,
      project_id: payments.id,
      title: "Broken Object-Level Authorization on Refund Endpoint",
      description:
        "Authenticated merchant users can query refund metadata belonging to sibling tenant accounts on legacy invoice endpoints.",
      severity: "high",
      cvss_score: 8.2,
      cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:L/A:N",
      cwe_id: "CWE-639",
      status: "in_review",
      affected_component: "POST /api/v2/refunds/[id]",
      assigned_to: auth.user.id,
      reported_by: auth.user.id,
      discovered_at: daysAgoIso(8),
      remediation_notes:
        "Enforce organization_id scope predicate in PostgreSQL RLS and server handler.",
    },
    {
      organization_id: orgId,
      project_id: telemetry.id,
      title: "Server-Side Request Forgery in Webhook Health Probe",
      description:
        "User-supplied webhook callback URLs are fetched without blocking link-local metadata IP ranges (169.254.169.254).",
      severity: "high",
      cvss_score: 8.6,
      cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:N/A:N",
      cwe_id: "CWE-918",
      status: "open",
      affected_component: "src/workers/webhook-prober.ts",
      assigned_to: auth.user.id,
      reported_by: auth.user.id,
      discovered_at: daysAgoIso(4),
      remediation_notes:
        "Resolve DNS prior to socket connection, enforce egress allowlist, and block RFC1918/link-local CIDRs.",
    },
    {
      organization_id: orgId,
      project_id: portal.id,
      title: "Stored XSS in Markdown Release Notes Renderer",
      description:
        "Raw HTML script attributes inside custom anchor tags bypass sanitizer configuration in customer changelog preview.",
      severity: "high",
      cvss_score: 7.4,
      cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:R/S:C/C:L/I:H/A:N",
      cwe_id: "CWE-79",
      status: "resolved",
      affected_component: "src/components/ReleaseNotes.tsx",
      assigned_to: auth.user.id,
      reported_by: auth.user.id,
      discovered_at: daysAgoIso(18),
      resolved_at: daysAgoIso(12),
      remediation_notes:
        "Enabled strict DOMPurify profile disallowing javascript: URIs and inline event handlers.",
    },
    {
      organization_id: orgId,
      project_id: identity.id,
      title: "Missing Rate Limiting on Password Reset Initiation",
      description:
        "Password reset endpoint lacks per-IP and per-account sliding-window rate limits.",
      severity: "medium",
      cvss_score: 5.8,
      cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:L",
      cwe_id: "CWE-307",
      status: "in_progress",
      affected_component: "POST /api/auth/reset-password",
      assigned_to: auth.user.id,
      reported_by: auth.user.id,
      discovered_at: daysAgoIso(11),
      remediation_notes:
        "Added sliding-window rate limiter (5 req / 15m) and normalized response latency.",
    },
    {
      organization_id: orgId,
      project_id: portal.id,
      title: "Session Cookie Missing SameSite=Lax Enforcement",
      description:
        "Legacy OAuth callback helper sets transient state cookie without explicit SameSite attribute.",
      severity: "medium",
      cvss_score: 5.4,
      cvss_vector: "CVSS:3.1/AV:N/AC:H/PR:N/UI:R/S:U/C:L/I:L/A:N",
      cwe_id: "CWE-352",
      status: "resolved",
      affected_component: "src/app/api/auth/callback/route.ts",
      assigned_to: auth.user.id,
      reported_by: auth.user.id,
      discovered_at: daysAgoIso(24),
      resolved_at: daysAgoIso(19),
      remediation_notes:
        "Configured HttpOnly, Secure, and SameSite=Lax flags across all auth cookies.",
    },
    {
      organization_id: orgId,
      project_id: payments.id,
      title: "Outdated TLS 1.1 Cipher Suite Permitted on Legacy Ingress",
      description:
        "Secondary webhook listener accepts TLS 1.1 CBC ciphers flagged during quarterly external perimeter scan.",
      severity: "medium",
      cvss_score: 5.3,
      cvss_vector: "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:N/A:N",
      cwe_id: "CWE-327",
      status: "open",
      affected_component: "infra/ingress-tls.yaml",
      assigned_to: auth.user.id,
      reported_by: auth.user.id,
      discovered_at: daysAgoIso(14),
      remediation_notes:
        "Restrict TLS minimum version to TLSv1.2+ with AEAD cipher suites only.",
    },
    {
      organization_id: orgId,
      project_id: telemetry.id,
      title: "Unbounded JSON Payload Parsing in SBOM Upload Route",
      description:
        "Multipart SBOM ingestion accepts payloads above 25MB in memory prior to schema validation.",
      severity: "medium",
      cvss_score: 4.9,
      cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:N/I:N/A:H",
      cwe_id: "CWE-400",
      status: "resolved",
      affected_component: "POST /api/sbom/ingest",
      assigned_to: auth.user.id,
      reported_by: auth.user.id,
      discovered_at: daysAgoIso(22),
      resolved_at: daysAgoIso(15),
      remediation_notes: "Added streaming byte-limit check at 2MB before JSON.parse.",
    },
    {
      organization_id: orgId,
      project_id: portal.id,
      title: "Verbose Stack Trace Returned on Malformed UUID Parameter",
      description:
        "Invalid UUID route parameters bubble raw database cast exception strings in staging error response.",
      severity: "low",
      cvss_score: 3.1,
      cvss_vector: "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:L/I:N/A:N",
      cwe_id: "CWE-209",
      status: "resolved",
      affected_component: "src/app/api/projects/[id]/route.ts",
      assigned_to: auth.user.id,
      reported_by: auth.user.id,
      discovered_at: daysAgoIso(27),
      resolved_at: daysAgoIso(25),
      remediation_notes:
        "Validate route UUIDs upfront with Zod and return standardized 400 JSON error.",
    },
    {
      organization_id: orgId,
      project_id: identity.id,
      title: "Content-Security-Policy Missing frame-ancestors Directive",
      description:
        "Login route sets X-Frame-Options: DENY but lacks modern CSP frame-ancestors defense-in-depth.",
      severity: "low",
      cvss_score: 3.5,
      cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:N/I:L/A:N",
      cwe_id: "CWE-1021",
      status: "accepted_risk",
      affected_component: "next.config.ts",
      assigned_to: auth.user.id,
      reported_by: auth.user.id,
      discovered_at: daysAgoIso(15),
      remediation_notes:
        "Added strict CSP frame-ancestors 'none' in application header hardening.",
    },
    {
      organization_id: orgId,
      project_id: portal.id,
      title: "Server Version Banner Exposed in Static Asset Response Header",
      description:
        "Edge proxy includes non-sensitive build identifier header useful for fingerprinting.",
      severity: "informational",
      cvss_score: 0.0,
      cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:N",
      cwe_id: "CWE-200",
      status: "open",
      affected_component: "edge-proxy.conf",
      assigned_to: auth.user.id,
      reported_by: auth.user.id,
      discovered_at: daysAgoIso(9),
      remediation_notes: "Strip X-Powered-By and internal build headers at CDN edge.",
    },
  ];

  const { error: vulnError } = await supabase
    .from("vulnerabilities")
    .insert(vulnerabilityRows);

  if (vulnError) {
    return NextResponse.json(
      { error: toSafeErrorMessage(vulnError, "Failed to seed vulnerabilities.") },
      { status: 400 }
    );
  }

  await supabase.rpc("log_security_event", {
    p_organization_id: orgId,
    p_action: "seed.demo_data",
    p_resource_type: "organization",
    p_resource_id: orgId,
    p_metadata: { projectsCount: 4, vulnerabilitiesCount: 12 },
    p_ip_address: getClientIp(request),
  });

  return NextResponse.json(
    { ok: true, projectsCreated: 4, vulnerabilitiesCreated: 12 },
    { status: 201, headers: rateLimit.headers }
  );
}
